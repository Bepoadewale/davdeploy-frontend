# Release 6 — cost visibility and usage management

This frontend release coordinates F6 and F16 with backend tasks B13, B15 and BD8.

The plan page already contains modeled monthly cost evidence, and the project spend panel can show
AWS budget actual and forecast values. They are separate sources today. The customer view must label
each source and period clearly, expose estimate assumptions and exclusions, and avoid presenting an
estimate or an AWS budget alert as a billing total or hard spend cap.

## Exit evidence

- Plan cost review shows the estimate range, components, assumptions, exclusions, source and
  limitations in a readable form.
- Project cost status distinguishes the modeled monthly estimate from actual month-to-date AWS
  charges and AWS's forecast. Actuals appear only when the backend has returned them; delayed or
  missing data stays visibly unavailable.
- Browser coverage proves that absent actual billing evidence is never rendered as zero, and that
  estimate, actual, forecast and AWS budget limit remain distinct.
