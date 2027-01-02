import { Link } from 'react-router-dom';
import { ProductVisual } from '../components/ProductVisual';

export default function HelpPage() {
  return (
    <div className="page">
      <div className="page-heading visual-page-heading">
        <div>
          <h1>Help</h1>
        </div>
        <ProductVisual kind="help" />
      </div>
      <div className="help-grid">
        <article className="panel">
          <span className="feature-icon">01</span>
          <h2>Get started</h2>
          <p>Choose a repository, describe your app and connect an AWS account.</p>
          <Link to="/plans/new">Create a plan</Link>
        </article>
        <article className="panel">
          <span className="feature-icon">02</span>
          <h2>Review and approve</h2>
          <p>Check the resources and the cost. Approving does not deploy.</p>
          <Link to="/history">See plan history</Link>
        </article>
        <article className="panel">
          <span className="feature-icon">03</span>
          <h2>Deploy</h2>
          <p>Start the deployment and follow it. If a step fails, the page says what to do.</p>
          <Link to="/activity">See activity</Link>
        </article>
      </div>
      <section className="panel changelog" aria-labelledby="customer-guides-title">
        <h2 id="customer-guides-title">Guides</h2>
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
        <h2>Good to know</h2>
        <ul>
          <li>AWS only for now.</li>
          <li>
            Works with a root Dockerfile, a Python Lambda (index.py), or a static site (index.html,
            or package.json with a build script).
          </li>
          <li>You approve twice: the plan, then the exact Terraform changes.</li>
          <li>
            If AWS denies a permission, update the DavDeploy stack when offered. Otherwise ask your
            AWS administrator. Do not give DavDeploy wider access.
          </li>
          <li>Include the request ID when you contact support.</li>
        </ul>
        <a className="button button-secondary" href="mailto:support@davdeploy.tech">
          Contact support
        </a>
        <Link className="button button-quiet" to="/settings">
          Send a support request
        </Link>
      </section>
    </div>
  );
}
