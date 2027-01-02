import { Link } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import PublicFooter from '../components/PublicFooter';
import WebsiteMedia from '../components/WebsiteMedia';
import { usePublicMetadata } from '../hooks/usePublicMetadata';

const workflow = [
  ['01', 'Connect', 'Your repository and AWS account.'],
  ['02', 'Plan', 'Get an architecture and a monthly cost.'],
  ['03', 'Review', 'Approve the exact changes, or don’t.'],
  ['04', 'Deploy', 'We apply that plan and check your app.'],
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M4 10h11M11 6l4 4-4 4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="m5 10 3 3 7-7" />
    </svg>
  );
}

export default function HomePage() {
  usePublicMetadata({
    title: 'DavDeploy | Deploy to your own AWS account',
    description:
      'Deploy to your own AWS account. See the cost and every change before you approve.',
    path: '/',
  });

  return (
    <main className="ac3-page">
      <header className="ac3-header">
        <Link className="ac3-brand" to="/" aria-label="DavDeploy home">
          <BrandMark />
          <span>DavDeploy</span>
        </Link>
        <Link className="ac3-header-action" to="/overview">
          Sign in <ArrowIcon />
        </Link>
      </header>

      <section className="ac3-hero" aria-labelledby="hero-heading">
        <div className="ac3-hero-copy">
          <p className="ac3-kicker">
            <span /> For small software teams
          </p>
          <h1 id="hero-heading">Deploy to your own AWS account</h1>
          <p className="ac3-hero-summary">
            No DevOps hire needed. See the cost and every change before you approve.
          </p>
          <div className="ac3-actions">
            <Link className="ac3-button ac3-button-primary" to="/login?mode=create-account">
              Start your free trial <ArrowIcon />
            </Link>
            <Link className="ac3-button ac3-button-secondary" to="/overview">
              Sign in
            </Link>
          </div>
        </div>

        <figure className="ac3-hero-product" aria-label="Illustrative davdeploy decision brief">
          <div className="ac3-product-topbar">
            <span>
              <i /> Plan
            </span>
            <small>Example</small>
          </div>
          <div className="ac3-product-canvas">
            <WebsiteMedia
              className="ac3-hero-media"
              src="/media/davdeploy/hero-idea-to-architecture.mp4"
              poster="/media/davdeploy/hero-idea-to-architecture-poster.jpg"
              label="architecture illustration"
              priority
            />
            <div className="ac3-plan-card">
              <p>Architecture</p>
              <h2>Serverless API with a private database</h2>
              <div className="ac3-plan-route" aria-label="Illustrative architecture">
                <span>API Gateway</span>
                <i />
                <span>Lambda</span>
                <i />
                <span>Aurora</span>
              </div>
            </div>
            <div className="ac3-status-card">
              <span>
                <CheckIcon />
              </span>
              <div>
                <small>Checks passed</small>
                <strong>Ready for review</strong>
              </div>
            </div>
          </div>
        </figure>
      </section>

      <section className="ac3-trust" aria-label="DavDeploy principles">
        <div>
          <strong>Your AWS account</strong>
        </div>
        <div>
          <strong>Cost shown first</strong>
        </div>
        <div>
          <strong>No AWS keys needed</strong>
        </div>
        <div>
          <strong>You approve every change</strong>
        </div>
      </section>

      <section
        className="ac3-media-section ac3-media-section-simplicity"
        aria-labelledby="simplicity-heading"
      >
        <div>
          <h2 id="simplicity-heading">Only what your app needs</h2>
          <p>You get the simplest setup that works. Add more when you need it.</p>
        </div>
        <img
          src="/media/davdeploy/simplicity.webp"
          width="2752"
          height="1536"
          loading="lazy"
          decoding="async"
          alt="An overloaded cloud stack simplified into a focused architecture"
        />
      </section>

      <section className="ac3-media-section ac3-media-section-cost" aria-labelledby="cost-heading">
        <img
          src="/media/davdeploy/cost-iceberg.webp"
          width="2752"
          height="1536"
          loading="lazy"
          decoding="async"
          alt="An illustration of visible compute cost and hidden operational cost"
        />
        <div>
          <h2 id="cost-heading">Know the cost first</h2>
          <p>Every plan shows an estimated monthly cost, including data transfer and monitoring.</p>
        </div>
      </section>

      <section id="workflow" className="ac3-workflow" aria-labelledby="workflow-heading">
        <div className="ac3-workflow-heading">
          <h2 id="workflow-heading">How it works</h2>
        </div>
        <ol>
          {workflow.map(([number, title, text]) => (
            <li key={number}>
              <span>{number}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ac3-governance" aria-labelledby="governance-heading">
        <WebsiteMedia
          src="/media/davdeploy/governance-human-approval.mp4"
          poster="/media/davdeploy/governance-human-approval-poster.jpg"
          label="governance illustration"
        />
        <div>
          <h2 id="governance-heading">AI plans. You approve.</h2>
          <p>AI can never approve a plan. Every decision is logged.</p>
          <Link to="/security" className="ac3-text-link">
            {' '}
            Security <ArrowIcon />
          </Link>
        </div>
      </section>

      <section className="ac3-use-cases" aria-labelledby="use-cases-heading">
        <div className="ac3-section-heading">
          <h2 id="use-cases-heading">What you can deploy</h2>
        </div>
        <img
          src="/media/davdeploy/use-cases.webp"
          width="2752"
          height="1536"
          loading="lazy"
          decoding="async"
          alt="Three example setups, from small to large"
        />
        <div className="ac3-use-case-grid">
          <article>
            <h3>Static site</h3>
            <p>An index.html, or a package.json with a build script.</p>
          </article>
          <article>
            <h3>Python API</h3>
            <p>An index.py that runs on AWS Lambda.</p>
          </article>
          <article>
            <h3>Container</h3>
            <p>An app with a Dockerfile.</p>
          </article>
        </div>
      </section>

      <section
        className="ac3-media-section ac3-media-section-ownership"
        aria-labelledby="ownership-heading"
      >
        <div>
          <h2 id="ownership-heading">You own it</h2>
          <p>Your app and data run in your AWS account, and stay there if you leave.</p>
        </div>
        <img
          src="/media/davdeploy/ownership.webp"
          width="2752"
          height="1536"
          loading="lazy"
          decoding="async"
          alt="A customer holding a protected cloud infrastructure environment"
        />
      </section>

      <section className="ac3-brand-close" aria-label="DavDeploy brand">
        <WebsiteMedia
          src="/media/davdeploy/brand-birth-of-davdeploy.mp4"
          poster="/media/davdeploy/brand-birth-of-davdeploy-poster.jpg"
          label="DavDeploy brand illustration"
        />
        <div className="ac3-brand-close-overlay">
          <BrandMark />
          <span>DavDeploy</span>
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}
