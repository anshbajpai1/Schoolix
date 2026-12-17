const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const date = value => value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Awaiting update';
const check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';

export function renderApplicantStatus(item, onSignOut) {
  document.body.classList.add('applicant-view');
  let card = document.getElementById('applicant-status-root');
  if (!card) {
    card = document.createElement('main');
    card.id = 'applicant-status-root';
    card.setAttribute('aria-label', 'Your application dashboard');
    document.body.append(card);
  }
  const signature = JSON.stringify(item);
  // Polling must not replay entrance animations or interrupt keyboard focus.
  if (card.dataset.application !== signature) {
    card.dataset.application = signature;
    const rejected = item.status === 'rejected';
    const approved = item.status === 'approved';
    const verified = Boolean(item.email_verified_at);
    const title = rejected ? 'Your application was rejected.' : approved ? 'Your school is approved.' : verified ? 'Your next chapter\nis under review.' : 'You’re one step closer.';
    const subtitle = rejected ? 'Your application has been reviewed. Read the decision below for your next steps.' : approved ? 'We’re preparing your school workspace. This page will open your dashboard when activation is complete.' : verified ? 'Your application is with the Schoolix team. Follow its progress right here—we’ll keep this page up to date.' : 'Check your inbox and verify your email so the Schoolix team can review your application.';
    const steps = [
      ['Application received', date(item.created_at), 'done'],
      ['Email verification', verified ? date(item.email_verified_at) : 'Open the verification link in your inbox', verified ? 'done' : rejected ? 'waiting' : 'active'],
      ['Team review', rejected ? 'Review completed' : approved ? 'Approved by the Schoolix team' : verified ? 'Your application is awaiting a decision' : 'Starts after email verification', approved || rejected ? 'done' : verified ? 'active' : 'waiting'],
      [rejected ? 'Application decision' : 'Workspace activation', rejected ? 'See the review note below' : approved ? 'Preparing your access' : 'Available after approval', rejected ? 'attention' : approved ? 'active' : 'waiting'],
    ];
    card.innerHTML = `<div class="application-dashboard ${rejected ? 'is-rejected' : ''}">
      <header class="application-topbar"><a class="application-brand" href="index.html" aria-label="Schoolix home"><img src="schoolix-app-icon.svg" alt="">Schoolix<span>APPLICATION PORTAL</span></a><button class="application-signout" id="applicantSignOut" type="button">Sign out <span aria-hidden="true">↗</span></button></header>
      <div class="application-layout"><section class="application-hero" aria-labelledby="applicationTitle">
        <span class="application-badge"><i aria-hidden="true"></i>${rejected ? 'Application rejected' : approved ? 'Approved · activating' : verified ? 'Under review' : 'Email verification pending'}</span>
        <div class="application-emblem" aria-hidden="true"><span class="application-orbit"></span><span class="application-emblem-core">${approved ? check : '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M13 8h16l7 7v25H13zM29 8v8h7M19 23h11M19 29h7"/><circle cx="34" cy="34" r="10" fill="currentColor" stroke="none"/><path d="m30 34 3 3 5-6" stroke="white"/></svg>'}</span><span class="application-spark spark-one"></span><span class="application-spark spark-two"></span></div>
        <h1 id="applicationTitle">${safe(title).replace(/\n/g, '<br>')}</h1><p class="application-intro">${safe(subtitle)}</p>
        <div class="application-school"><span class="application-school-icon" aria-hidden="true">${check}</span><div><span>YOUR SCHOOL</span><h2>${safe(item.school_name)}</h2><p>${safe([item.city, item.state].filter(Boolean).join(', '))}</p></div></div>
      </section><section class="application-progress" aria-labelledby="applicationProgressTitle"><div class="application-section-label">EVERY STEP, IN ONE PLACE</div><h2 id="applicationProgressTitle">Application progress</h2><ol class="application-timeline">${steps.map(([label, detail, state], index) => `<li class="${state}" ${state === 'active' ? 'aria-current="step"' : ''}><span class="application-step-icon" aria-hidden="true">${state === 'done' ? check : index + 1}</span><div><h3>${safe(label)}${state === 'active' ? '<span class="application-current">Current</span>' : ''}</h3><p>${safe(detail)}</p></div></li>`).join('')}</ol><div class="application-live"><span class="application-live-dot" aria-hidden="true"></span><div><strong>Live status updates</strong><p id="applicationFreshness" role="status" aria-live="polite"></p></div></div></section></div>
      ${rejected || item.review_note ? `<section class="application-note"><span class="application-section-label">${rejected ? 'REASON FOR REJECTION' : 'A NOTE FROM THE TEAM'}</span><p>${safe(item.review_note || 'Please contact schoolixteam@gmail.com for details.')}</p>${item.reviewed_at ? `<small>Reviewed ${safe(date(item.reviewed_at))}</small>` : ''}</section>` : ''}
      <section class="application-details" aria-label="Application details"><div><span>APPLICANT</span><strong>${safe(item.owner_name)}</strong><small>${safe(item.email)}</small></div><div><span>${approved ? 'APPROVED PLAN' : 'REQUESTED PLAN'}</span><strong>${safe(item.approved_plan || item.requested_plan || 'Not specified')}</strong><small>Validity requested until ${safe(date(item.approved_expiry || item.requested_expiry))}</small></div><div><span>SUBMITTED ON</span><strong>${safe(date(item.created_at))}</strong><small>Your application is saved securely</small></div></section>
      <footer class="application-footer"><span>Made for the schools of tomorrow.</span><span>Schoolix · Application portal</span></footer></div>`;
    document.getElementById('applicantSignOut').addEventListener('click', onSignOut);
  }
  const freshness = document.getElementById('applicationFreshness');
  freshness.textContent = `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Checks every 15 seconds`;
  return freshness;
}
