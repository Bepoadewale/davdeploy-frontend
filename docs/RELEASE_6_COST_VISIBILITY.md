# Release 6 — cost visibility and usage management

This frontend release coordinates F6 and F16 with backend tasks B13, B15 and BD8.

The plan page presents the modeled monthly range, pricing catalog and estimate date, component
ranges, and assumptions. The project spend panel labels AWS Budget actual charges and forecast as
current-month project data, alongside the full-month estimate and configured budget limit. These
amounts are not a like-for-like revision reconciliation: project charges can include earlier
revisions, and AWS billing data may be delayed. Nothing in this view stops AWS resources or caps the
customer's bill.

## Exit evidence

- Plan cost review shows the estimate range, components, pricing catalog, estimate date,
  assumptions, exclusions when supplied, and limitations in a readable form.
- Project cost status distinguishes the modeled monthly estimate from actual month-to-date AWS
  charges and AWS's forecast. Actuals appear only when the backend has returned them; delayed or
  missing data stays visibly unavailable.
- Browser coverage proves that absent actual billing evidence is never rendered as zero, and that
  estimate, actual, forecast and AWS budget limit remain distinct.

## Evidence boundary

The browser formats backend values and does not derive prices or billing totals. The API currently
uses AWS Budgets calculated spend with `current_month` and `retrieved_at` metadata. A missing actual
amount is reported as unavailable, not zero. Representative live workload reconciliation remains
open until observed AWS charges can be paired with the workload and billing period.
