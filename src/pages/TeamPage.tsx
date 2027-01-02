import { Link } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import PublicFooter from '../components/PublicFooter';
import { usePublicMetadata } from '../hooks/usePublicMetadata';

export default function TeamPage() {
  usePublicMetadata({
    title: 'Team | DavDeploy',
    description: 'Meet Adewale Ayeni-Bepo, founder of DavDeploy.',
    path: '/team',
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

      <article className="ac3-editorial" aria-labelledby="team-heading">
        <h1 id="team-heading">Meet the founder</h1>
        <div className="ac3-founder-profile">
          <img
            className="ac3-founder-portrait"
            src="/images/adewale-ayeni-bepo.jpeg"
            width="1254"
            height="1254"
            alt="Adewale Ayeni-Bepo, founder of DavDeploy"
          />
          <div className="ac3-founder-copy">
            <h2>Adewale Ayeni-Bepo</h2>
            <p className="ac3-founder-role">Founder</p>
            <p>
              Adewale is a cloud and platform engineer. His work covers AWS, Kubernetes, Terraform,
              CI/CD, security and cloud cost.
            </p>
            <p>
              He built DavDeploy so small teams can use AWS without the usual cost and complexity.
            </p>
            <div className="ac3-founder-contact">
              <a href="mailto:bepoadewale@davdeploy.tech">bepoadewale@davdeploy.tech</a>
              <a
                href="https://www.linkedin.com/in/adewale-ayeni-bepo/"
                target="_blank"
                rel="noreferrer"
              >
                LinkedIn
              </a>
            </div>
          </div>
        </div>
      </article>
      <PublicFooter />
    </main>
  );
}
