/**
 * Explains why a contact attempt failed, based on the ?reason= set by the
 * /wa and /contact Pages Functions.
 */
(function() {
  "use strict";

  const messages = {
    challenge: 'The anti-bot check could not be verified. Please go back and try again.',
    fields: 'Some required fields were missing. Please go back and fill in the form again.',
    delivery: 'The message could not be delivered right now. Please try again in a few minutes.',
    config: 'The contact endpoint is not configured yet.'
  };

  const reason = new URLSearchParams(window.location.search).get('reason');
  const detail = messages[reason];
  if (!detail) return;

  const target = document.getElementById('reason');
  if (!target) return;

  target.insertAdjacentHTML('afterbegin', detail + ' ');
})();
