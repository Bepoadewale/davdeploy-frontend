import { Link } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import PublicFooter from '../components/PublicFooter';
import WebsiteMedia from '../components/WebsiteMedia';
import { usePublicMetadata } from '../hooks/usePublicMetadata';

export default function AboutPage() {
  usePublicMetadata({
    title: 'About Us | DavDeploy',
    description: 'What DavDeploy does and why it exists.',
    path: '/about',
  });

  return (
    <main className="ac3-page ac3-editorial-page">
      <header className="ac3-header">
        <Link className="ac3-brand" to="/" aria-label="DavDeploy home">
          <BrandMark />
          <span>DavDeploy</span>
        </Link>
        <Link className="ac3-header-action" to="/">
          Home
        </Link>
      </header>

      <article className="ac3-editorial ac3-about" aria-labelledby="about-heading">
        <h1 id="about-heading">About DavDeploy</h1>
        <p className="ac3-intro">
          Describe your app. DavDeploy plans the AWS setup, shows the cost, and deploys it to your
          account once you approve.
        </p>

        <section aria-labelledby="why-heading">
          <h2 id="why-heading">Why it exists</h2>
          <p>
            Small teams lose weeks to AWS before anyone uses their product. DavDeploy picks the
            simplest, cheapest setup that works.
          </p>
          <figure className="ac3-about-media ac3-about-complexity">
            <WebsiteMedia
              src="/media/davdeploy/about-complexity-to-clarity.mp4"
              poster="/media/davdeploy/about-complexity-to-clarity-poster.jpg"
              label="complexity to clarity animation"
            />
          </figure>
        </section>

        <section aria-labelledby="clouds-heading">
          <h2 id="clouds-heading">AWS only, for now</h2>
          <p>Other clouds may follow.</p>
          <figure className="ac3-about-media ac3-about-future">
            <img
              src="/media/davdeploy/about-future-vision.webp"
              width="1376"
              height="768"
              loading="lazy"
              decoding="async"
              alt="Illustration of a future multicloud infrastructure landscape"
            />
          </figure>
        </section>

        <section aria-labelledby="approach-heading">
          <h2 id="approach-heading">You stay in control</h2>
          <img
            className="ac3-about-security-media"
            src="/media/davdeploy/security.webp"
            width="2752"
            height="1536"
            loading="lazy"
            decoding="async"
            alt="An illustration of protected cloud infrastructure with security controls"
          />
          <p>AI plans. You approve. Every change is logged.</p>
        </section>

        <div className="ac3-about-closing">
          <p>Founded in October 2026.</p>
          <Link to="/team">Meet the founder</Link>
        </div>
      </article>
      <PublicFooter />
    </main>
  );
}
