import { Link, useLocation } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import PublicFooter from '../components/PublicFooter';
import { usePublicMetadata } from '../hooks/usePublicMetadata';

type CustomerInfo = {
  title: string;
  description: string;
  intro: string;
  sections: { heading: string; text: string; bullets?: string[] }[];
};

const supportEmail = 'support@davdeploy.tech';

const pages: Record<string, CustomerInfo> = {
  security: {
    title: 'Security and trust',
    description: 'How DavDeploy separates source access, AWS permissions and deployment approval.',
    intro:
      'DavDeploy prepares a reviewed AWS plan for a customer-owned account. The service is in a guided pilot stage; this page describes implemented boundaries and does not claim an independent security certification.',
    sections: [
      {
        heading: 'Your account and approval',
        text: 'DavDeploy uses a customer-installed AWS connection role. The plan role checks proposed changes; the separate deploy role applies only after an authorized workspace member approves the exact saved plan. A model cannot approve or execute a change.',
        bullets: [
          'The application and its AWS workload resources run in your AWS account.',
          'Estimated monthly cost is shown separately from AWS charges; an estimate is not a bill or a hard spend cap.',
          'AWS budget alerts notify you but do not automatically stop resources.',
        ],
      },
      {
        heading: 'Repository access',
        text: 'Private GitHub access uses the configured GitHub App and a short-lived, repository-scoped contents-read token. The selected source commit is pinned for the plan and checked again by the builder. DavDeploy does not ask for a pasted GitHub token or AWS access key.',
      },
      {
        heading: 'Limits and contact',
        text: 'DavDeploy supports AWS and a defined set of repository layouts. It does not claim SOC 2, ISO 27001 or other independent certification. Ask about current security controls and pilot scope before connecting a production repository.',
      },
    ],
  },
  privacy: {
    title: 'Privacy notice',
    description: 'What DavDeploy processes to operate a workspace and prepare deployments.',
    intro:
      'DavDeploy is onboarding pilot customers by agreement. This summary describes the product data flow; the written pilot terms will identify the applicable retention and processing commitments.',
    sections: [
      {
        heading: 'Information used',
        text: 'The service processes sign-in and workspace membership details, project and repository references, the commit selected for a plan, workload descriptions, bounded repository analysis, proposed plans, approvals, usage records and support requests.',
        bullets: [
          'A planning request can send your workload description, selected source reference and bounded repository context to the configured model service.',
          'A build reads the pinned source commit through the authorized GitHub App. Short-lived source tokens are not stored as durable run evidence.',
          'Do not submit passwords, keys, access tokens, production records or other secrets in prompts, manifests or support requests.',
        ],
      },
      {
        heading: 'Where it is processed',
        text: 'The hosted control plane stores workspace and decision records. GitHub provides repository access, Amazon Cognito provides hosted sign-in, AWS provides model and cloud services, and Cloudflare Pages serves the browser application. AWS workload resources and application data are created in your AWS account.',
      },
      {
        heading: 'Requests and retention',
        text: 'Workspace export and deletion requests are recorded for operator processing. A submitted request is not proof that deletion has completed, and DavDeploy does not claim an automatic purge. Contact support before connecting a repository if you need a retention schedule or deletion commitment for your pilot.',
      },
    ],
  },
  terms: {
    title: 'Pilot terms and service boundaries',
    description: 'The current scope and customer responsibilities for a DavDeploy pilot.',
    intro:
      'DavDeploy currently offers a guided pilot by written agreement. This page summarizes the product boundary; the pilot order and applicable contractual terms are provided before paid work begins.',
    sections: [
      {
        heading: 'Supported service',
        text: 'The current product prepares and governs AWS infrastructure for supported GitHub repository layouts. A pilot has an agreed workload, repository, AWS region, price and support contact. Availability and scope are confirmed before onboarding.',
      },
      {
        heading: 'Your responsibilities',
        text: 'You own the AWS account, review each exact infrastructure plan, decide whether to approve it, and pay AWS directly for resources, data transfer and related services. Keep credentials and production secrets out of repository descriptions and support messages.',
      },
      {
        heading: 'Cost and lifecycle',
        text: 'DavDeploy estimates infrastructure cost before approval, but AWS bills actual usage and may include charges the estimate excludes. AWS budget notifications are alerts, not a spending lock. Before teardown, review any resources or final database backup you choose to retain.',
      },
      {
        heading: 'No unsupported promises',
        text: 'A plan approval is not a health guarantee. Automatic deployment on every source push, automatic spend shutdown, and independent security certification are not promised by these pilot pages. The written pilot terms govern any purchased service.',
      },
    ],
  },
  pricing: {
    title: 'Pricing and guided pilot',
    description: 'How DavDeploy pilot pricing and separate AWS infrastructure charges work.',
    intro:
      'DavDeploy does not offer self-service checkout or publish a fixed subscription price today. Pilot availability, workload scope, support and DavDeploy fees are agreed in writing before paid work starts.',
    sections: [
      {
        heading: 'Two separate costs',
        text: 'DavDeploy will provide a written quote for the agreed pilot. AWS bills you directly for the infrastructure that you approve and use. You keep the AWS account and can inspect those charges in AWS Billing.',
      },
      {
        heading: 'Estimate before approval',
        text: 'Each supported plan shows an estimated monthly range, its pricing source and known assumptions or exclusions where available. It is a planning estimate, not an invoice, guarantee or hard cap. Usage, region, data transfer and AWS billing timing can change the actual charge.',
      },
      {
        heading: 'Ask about a pilot',
        text: 'Email support with your application type, repository visibility and target AWS region. Do not include credentials or secrets. DavDeploy will confirm fit, scope, fees and customer responsibilities before requesting access.',
      },
    ],
  },
  disconnect: {
    title: 'Disconnect and close a pilot',
    description: 'How to stop access and request export or deletion of DavDeploy workspace data.',
    intro:
      'Close out running AWS resources before removing access. Disconnecting an account or source repository does not by itself prove that workload resources or control-plane records have been deleted.',
    sections: [
      {
        heading: 'Before disconnecting',
        text: 'Use the workspace lifecycle controls to tear down resources you no longer need. Review the teardown result, any surviving resources and any final database snapshot you chose to keep. AWS charges continue for resources that remain in your account.',
      },
      {
        heading: 'Remove access',
        text: 'Remove the DavDeploy GitHub App installation for the repositories you no longer want to share. To revoke AWS access, remove the DavDeploy connection role stack after checking that no active deployment or teardown depends on it. Contact support if the workspace no longer lets you complete those steps.',
      },
      {
        heading: 'Export or deletion request',
        text: 'Submit a workspace data export or deletion request through the available account controls or email support. Requests are recorded for operator processing; wait for written confirmation before treating a request as complete.',
      },
    ],
  },
  faq: {
    title: 'Frequently asked questions',
    description: 'Answers about supported applications, approvals, AWS access and cost.',
    intro:
      'DavDeploy is designed for small software teams that need their application infrastructure in their own AWS account and do not have a dedicated DevOps engineer.',
    sections: [
      {
        heading: 'Which cloud does it support?',
        text: 'AWS is the currently supported cloud. Other providers are not available for customer deployments today.',
      },
      {
        heading: 'Does DavDeploy need my cloud keys?',
        text: 'No. You connect an AWS account through a role stack you install in your account. DavDeploy checks the role permissions and requests approval before applying a saved plan.',
      },
      {
        heading: 'Can AI deploy without me?',
        text: 'No. The model proposes a plan. Deterministic checks validate it, and an authorized workspace member approves the exact plan before an apply.',
      },
      {
        heading: 'Why not use a hosted app platform?',
        text: 'If a managed platform meets your needs, it may be simpler. DavDeploy is for teams that need the workload in their own AWS account and want an approval and cost review before changes.',
      },
      {
        heading: 'What applications work?',
        text: 'Supported repository inputs include a root Dockerfile, a supported Python Lambda entry point, a root static index.html, or a root package.json with a build script. Nested monorepos and other runtimes are not supported on this path.',
      },
      {
        heading: 'Will a budget alert stop AWS resources?',
        text: 'No. AWS budget notifications alert you; they do not stop or suspend a workload. The estimate also is not a guaranteed cap on the AWS bill.',
      },
    ],
  },
  support: {
    title: 'Support',
    description: 'How to contact DavDeploy during a guided pilot and what to include.',
    intro:
      'DavDeploy pilots are operator-assisted. Email is the current support channel; response times are agreed for each pilot and no general service-level commitment is published.',
    sections: [
      {
        heading: 'Contact',
        text: `Email ${supportEmail} with the workspace name, project, approximate time and the visible run or plan reference. Include the step you were on and the message shown so support can find the right evidence.`,
      },
      {
        heading: 'Protect your account',
        text: 'Never email passwords, TOTP codes, AWS access keys, private keys, GitHub tokens, database passwords or production customer data. DavDeploy support will not ask you to send those values.',
      },
      {
        heading: 'Urgent security issue',
        text: 'Use the subject “Security report” and include a safe description of the affected workspace and time. Do not attach exploit payloads or sensitive data unless support provides a secure route.',
      },
    ],
  },
};

export default function PublicCustomerInfoPage() {
  const location = useLocation();
  const slug = location.pathname.slice(1);
  const page = pages[slug] ?? pages.faq;
  usePublicMetadata({
    title: `${page.title} | DavDeploy`,
    description: page.description,
    path: `/${slug}`,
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
      <article
        className="ac3-editorial ac3-about ac3-customer-info"
        aria-labelledby="customer-info-heading"
      >
        <p className="ac3-eyebrow">Customer information</p>
        <h1 id="customer-info-heading">{page.title}</h1>
        <p className="ac3-intro">{page.intro}</p>
        {page.sections.map((section, index) => (
          <section key={section.heading} aria-labelledby={`customer-info-section-${index}`}>
            <h2 id={`customer-info-section-${index}`}>{section.heading}</h2>
            <p>{section.text}</p>
            {section.bullets && (
              <ul>
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <p className="ac3-customer-info-contact">
          Questions? <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
        </p>
      </article>
      <PublicFooter />
    </main>
  );
}
