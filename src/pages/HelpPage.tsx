import { Link } from 'react-router-dom';
import { ProductVisual } from '../components/ProductVisual';

export default function HelpPage() {
  return (
    <div className="page">
      <div className="page-heading visual-page-heading">
        <div>
          <p className="eyebrow">Help & updates</p>
          <h1>Plan. Approve. Prepare.</h1>
          <p>Clear decisions before any cloud change.</p>
        </div>
        <ProductVisual kind="help" />
      </div>
      <div className="help-grid">
        <article className="panel">
          <span className="feature-icon">01</span>
          <h2>Get started</h2>
          <p>
            Choose a repository, describe the workload, and connect the AWS account where it should
            run. Public repositories do not require a GitHub installation.
          </p>
          <Link to="/plans/new">Start a plan</Link>
        </article>
        <article className="panel">
          <span className="feature-icon">02</span>
          <h2>Review before approval</h2>
          <p>
            Check the selected resources, estimated cost, assumptions, exclusions and exact plan
            digest. Approval records your decision; it does not start a deployment.
          </p>
          <Link to="/history">Review plan history</Link>
        </article>
        <article className="panel">
          <span className="feature-icon">03</span>
          <h2>Follow deployment and recovery</h2>
          <p>
            Follow the recorded plan, permission check, apply and health-check states. If a step
            fails, use the returned guidance and request ID; DavDeploy does not make its role wider
            automatically.
          </p>
          <Link to="/activity">Inspect activity</Link>
        </article>
      </div>
      <section className="panel changelog" aria-labelledby="customer-guides-title">
        <p className="eyebrow">Step-by-step help</p>
        <h2 id="customer-guides-title">Customer guides</h2>
        <ul>
          <li>
            <a
              href="https://github.com/Bepoadewale/davdeploy-frontend/blob/main/docs/customer-guides/GETTING_STARTED.md"
              target="_blank"
              rel="noreferrer"
            >
              Get started
            </a>
          </li>
          <li>
            <a
              href="https://github.com/Bepoadewale/davdeploy-frontend/blob/main/docs/customer-guides/AWS_ACCOUNT_CONNECTION.md"
              target="_blank"
              rel="noreferrer"
            >
              Connect an AWS account
            </a>
          </li>
          <li>
            <a
              href="https://github.com/Bepoadewale/davdeploy-frontend/blob/main/docs/customer-guides/DEPLOY_UPDATE_ROLLBACK.md"
              target="_blank"
              rel="noreferrer"
            >
              Deploy, update and recover
            </a>
          </li>
          <li>
            <a
              href="https://github.com/Bepoadewale/davdeploy-frontend/blob/main/docs/customer-guides/TROUBLESHOOTING.md"
              target="_blank"
              rel="noreferrer"
            >
              Troubleshooting
            </a>
          </li>
        </ul>
      </section>
      <section className="panel changelog">
        <p className="eyebrow">Current release</p>
        <h2>What is available today</h2>
        <ul>
          <li>Plan with repository and cloud-account context.</li>
          <li>Review immutable plan evidence and record the decision for that exact plan.</li>
          <li>Connect AWS through a customer-owned role; no browser access keys are requested.</li>
          <li>
            AWS is available today. Azure, Google Cloud, and other providers are planned, not
            active.
          </li>
          <li>
            Deploy and tear down a serverless HTTP API with a queue worker and a DynamoDB table,
            through a deploy role you install. Other workload types are planned.
          </li>
          <li>
            A revision approval or a plan is not a deployment. Each Terraform plan needs its own
            review and approval, and an approved plan is applied only after the separate deploy
            action.
          </li>
          <li>
            If a plan is denied, read the AWS action and resource in the permission result. Update
            only the DavDeploy role stack when it is offered; ask your AWS administrator about an
            account policy denial. Do not retry with broader access.
          </li>
          <li>
            Use the request ID when contacting support about an invitation, connection or run.
          </li>
        </ul>
        <a className="button button-secondary" href="mailto:support@davdeploy.tech">
          Contact support
        </a>
        <Link className="button button-quiet" to="/settings">
          Record a support request
        </Link>
      </section>
    </div>
  );
}
