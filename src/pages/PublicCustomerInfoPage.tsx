import { Link, useLocation } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import PublicFooter from '../components/PublicFooter';
import { usePublicMetadata } from '../hooks/usePublicMetadata';

type CustomerInfo = {
  title: string;
  description: string;
  intro: string;
  updated?: string;
  plans?: { name: string; price: string; period: string; text: string; includes: string[] }[];
  sections: { heading: string; text: string; bullets?: string[] }[];
};

const supportEmail = 'support@davdeploy.tech';
const updated = '1 January 2027';

const pages: Record<string, CustomerInfo> = {
  security: {
    title: 'Security and trust',
    description: 'How DavDeploy separates source access, AWS permissions and deployment approval.',
    intro:
      'DavDeploy prepares a reviewed AWS plan for an AWS account you own. This page describes the controls that are in place today. DavDeploy does not hold an independent security certification.',
    sections: [
      {
        heading: 'Your account and approval',
        text: 'You connect AWS by installing a DavDeploy role stack in your own account. The plan role checks proposed changes; the separate deploy role applies only after an authorized workspace member approves the exact saved plan. A model cannot approve or run a change.',
        bullets: [
          'Your application and its AWS resources run in your AWS account.',
          'The estimated monthly cost is shown before approval. It is an estimate, not a bill or a hard spend cap.',
          'AWS budget alerts notify you but do not stop resources.',
        ],
      },
      {
        heading: 'Repository access',
        text: 'Private repositories are read through the DavDeploy GitHub App, installed on your GitHub account. A workspace sees only the repositories that the GitHub user who connected it can reach, and each build uses a short-lived, read-only token limited to one repository. The source commit is pinned for the plan and checked again by the builder. DavDeploy never asks for a GitHub token or AWS access key.',
      },
      {
        heading: 'Sign-in and workspaces',
        text: 'Sign-in uses Amazon Cognito with email verification and an authenticator app (TOTP). Each workspace’s projects, plans, connections and records are isolated from every other workspace.',
      },
      {
        heading: 'Reporting a vulnerability',
        text: `Email ${supportEmail} with the subject “Security report”. Describe the issue and the affected workspace and time, without sending exploit payloads or other people’s data. We acknowledge reports within two business days.`,
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated,
    description:
      'What personal data DavDeploy collects, why, where it is processed and your rights.',
    intro:
      'This policy explains how DavDeploy (“we”, “us”) handles personal data when you visit davdeploy.tech, create a workspace, or use the service. For data inside the AWS resources you deploy, you are the controller and DavDeploy does not access it.',
    sections: [
      {
        heading: 'Data we collect',
        text: 'We collect only what is needed to run the service:',
        bullets: [
          'Account data: email address, sign-in identifiers, authenticator enrolment state, workspace name, members and roles.',
          'Service data: projects, repository names and selected branches and commits, bounded repository analysis (manifest files such as package.json or a Dockerfile), workload descriptions you enter, plans, cost estimates, approvals, deployment and teardown records, and audit events.',
          'Connection data: your AWS account ID and the role ARNs of the stack you install, and the IDs of your GitHub App installations. We do not store AWS keys or GitHub tokens.',
          'Usage and technical data: request logs, IP address, browser type and error reports, kept for security and reliability.',
          'Support data: messages you send to support.',
        ],
      },
      {
        heading: 'How we use it',
        text: 'To provide and secure the service (performance of our contract with you), to prevent abuse and keep records of approvals and changes (legitimate interests), to send service and security emails, and to meet legal obligations. We do not sell personal data, and we do not use your repository content or prompts to train models.',
      },
      {
        heading: 'Model processing',
        text: 'To draft a plan, your workload description and bounded repository context are sent to Amazon Bedrock in the AWS us-east-1 region. Under AWS’s terms, Bedrock does not store prompts or use them to train models.',
      },
      {
        heading: 'Where it is processed',
        text: 'Service data is stored in AWS in the United States (us-east-1). The providers that process data for us are listed on the Subprocessors page. Where data leaves the UK or EEA, we rely on the providers’ standard contractual clauses or equivalent safeguards.',
      },
      {
        heading: 'Retention',
        text: 'Account and service data are kept while your workspace is open. After you close a workspace, we delete its data within 30 days, except records we must keep for security, fraud prevention or legal reasons, which we keep for up to 12 months. Backups roll off within 7 days of that.',
      },
      {
        heading: 'Your rights',
        text: `Depending on where you live, you may have the right to access, correct, export or delete your personal data, to object to or restrict its processing, and to complain to your data protection authority. Email ${supportEmail} from your account’s address; we reply within 30 days.`,
      },
      {
        heading: 'Cookies',
        text: 'We use only cookies needed for sign-in and session security. We do not use advertising or cross-site tracking cookies.',
      },
      {
        heading: 'Changes',
        text: 'We will post changes here and, for material changes, email workspace administrators before they take effect.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated,
    description: 'The agreement between you and DavDeploy for using the service.',
    intro:
      'These terms govern your use of DavDeploy. By creating a workspace you agree to them on behalf of yourself or the organization you represent. If you do not agree, do not use the service.',
    sections: [
      {
        heading: '1. The service',
        text: 'DavDeploy analyses a GitHub repository you connect, drafts infrastructure plans for your own AWS account, estimates their cost, and applies a plan only after an authorized member of your workspace approves it. Supported application layouts, regions and features are described in the product and may change.',
      },
      {
        heading: '2. Your account',
        text: 'You must be at least 18 and able to form a binding contract. Keep your sign-in and authenticator secure, and make sure workspace members are authorized by you. You are responsible for activity in your workspace.',
      },
      {
        heading: '3. Your AWS account and costs',
        text: 'You own the AWS account you connect and are solely responsible for every charge AWS bills for resources, data transfer and other services, including charges caused by approved plans. Cost estimates and budget alerts are aids, not guarantees or caps. Review each plan before approving it.',
      },
      {
        heading: '4. Your content',
        text: 'You keep all rights in your repositories, descriptions and applications (“Your Content”). You grant us a limited licence to process Your Content only to provide the service. You confirm you have the right to connect each repository and AWS account.',
      },
      {
        heading: '5. Acceptable use',
        text: 'You must follow the Acceptable Use Policy. We may suspend a workspace that breaches it or that puts the service, other customers or third parties at risk, telling you why where we lawfully can.',
      },
      {
        heading: '6. Trial, fees and payment',
        text: 'A new workspace starts with a free trial with the limits shown on the Pricing page. Paid plans are billed monthly in advance at the published price, plus applicable taxes, and renew until cancelled. Fees are not refundable except where the law requires. We may change prices with 30 days’ notice; the change applies from your next billing period.',
      },
      {
        heading: '7. Cancellation and termination',
        text: 'You may cancel at any time; your plan stays active to the end of the paid period. Either party may end these terms if the other materially breaches them and does not fix the breach within 15 days of notice. Before closing a workspace, tear down resources you no longer want: resources in your AWS account remain yours, and AWS keeps billing for them.',
      },
      {
        heading: '8. Availability and changes',
        text: 'We aim to keep the service available but do not promise uninterrupted operation, and no service-level credits apply unless agreed in writing. We may change or discontinue features, and we will give 30 days’ notice before removing a feature you rely on in a paid plan.',
      },
      {
        heading: '9. Disclaimers',
        text: 'Except as stated in these terms, the service is provided “as is”. We do not warrant that plans are free of errors, that deployments will meet your requirements, or that cost estimates will match your AWS bill. Nothing in these terms excludes a warranty or right that cannot be excluded by law.',
      },
      {
        heading: '10. Limitation of liability',
        text: 'To the extent permitted by law, neither party is liable for indirect or consequential loss, or for loss of profits, revenue or data. Our total liability under these terms in any 12 months is limited to the fees you paid us in that period, or US$100 if greater. These limits do not apply to liability that cannot be limited by law.',
      },
      {
        heading: '11. Indemnity',
        text: 'You will defend and indemnify us against third-party claims arising from Your Content, your applications, or your breach of the Acceptable Use Policy.',
      },
      {
        heading: '12. General',
        text: 'We may update these terms; material changes are emailed to workspace administrators at least 30 days before they apply. These terms, the Privacy Policy and the Acceptable Use Policy are the whole agreement between us about the service. If a provision is unenforceable, the rest continues to apply.',
      },
      {
        heading: 'Contact',
        text: `Questions about these terms: ${supportEmail}.`,
      },
    ],
  },
  'acceptable-use': {
    title: 'Acceptable Use Policy',
    updated,
    description: 'What you may not do with DavDeploy.',
    intro:
      'DavDeploy runs builds and deployments for many customers. To keep the service safe and fair, you may not use it, or let anyone else use it, to do any of the following.',
    sections: [
      {
        heading: 'Prohibited use',
        text: 'Do not:',
        bullets: [
          'Build or deploy malware, phishing, spam, or software that attacks, scans or overloads systems you are not authorized to test.',
          'Mine cryptocurrency, or run workloads unrelated to building and deploying your application, in DavDeploy’s build environment.',
          'Deploy content or services that are illegal, infringe others’ rights, or exploit or harm minors.',
          'Connect a repository or AWS account you are not authorized to use, or try to reach another workspace’s data.',
          'Probe, scan or test the security of DavDeploy itself, except under our vulnerability reporting process.',
          'Get around usage limits or trial rules, for example by opening many workspaces, or resell the service without our written agreement.',
          'Put secrets, passwords or regulated personal data into workload descriptions, prompts or support messages.',
        ],
      },
      {
        heading: 'Enforcement',
        text: 'We may cancel builds, limit usage, or suspend or close workspaces that break this policy, and we may report illegal activity to the authorities. Where we can, we tell you first and give you a chance to fix the problem.',
      },
      {
        heading: 'Reporting abuse',
        text: `Report abuse to ${supportEmail} with the subject “Abuse report”.`,
      },
    ],
  },
  subprocessors: {
    title: 'Subprocessors',
    updated,
    description: 'The third-party providers that process customer data for DavDeploy.',
    intro:
      'These providers process customer data on our behalf to run DavDeploy. We give 30 days’ notice on this page before adding a subprocessor.',
    sections: [
      {
        heading: 'Amazon Web Services (United States, us-east-1)',
        text: 'Hosting of the control plane: API, database, build and deployment jobs, sign-in (Amazon Cognito), secrets storage, logs and monitoring. Plan drafting uses Amazon Bedrock (Amazon Nova models) in the same region.',
      },
      {
        heading: 'Cloudflare (global)',
        text: 'Website delivery (Cloudflare Pages), DNS, TLS, and the edge proxy in front of the API; inbound email routing for davdeploy.tech.',
      },
      {
        heading: 'GitHub (United States)',
        text: 'Repository access through the DavDeploy GitHub App that you install, and the installation events GitHub sends us.',
      },
      {
        heading: 'Resend (United States)',
        text: 'Delivery of sign-in codes, invitations and service emails.',
      },
    ],
  },
  pricing: {
    title: 'Pricing',
    description: 'DavDeploy plans and prices, and how AWS charges work.',
    intro:
      'Start with a free 14-day trial; no card needed. DavDeploy fees cover planning, review and deployment. AWS bills you directly for the resources you approve.',
    plans: [
      {
        name: 'Free trial',
        price: 'US$0',
        period: 'for 14 days',
        text: 'Every new workspace.',
        includes: ['25 plans', '25 repository analyses', '10 deployment jobs'],
      },
      {
        name: 'Starter',
        price: 'US$49',
        period: 'per workspace per month',
        text: 'For one team shipping a few services.',
        includes: [
          '100 plans a month',
          '100 repository analyses a month',
          '40 deployment jobs a month',
          'Email support answered within two business days',
        ],
      },
      {
        name: 'Team',
        price: 'US$149',
        period: 'per workspace per month',
        text: 'For teams deploying often.',
        includes: [
          '400 plans a month',
          '400 repository analyses a month',
          '150 deployment jobs a month',
          'Email support answered within one business day',
        ],
      },
    ],
    sections: [
      {
        heading: 'What counts as a deployment job',
        text: 'Each packaging, deploy or teardown run.',
      },
      {
        heading: 'Upgrading',
        text: `A workspace administrator emails ${supportEmail} with the workspace name and plan. We send an invoice, and the plan starts when it is paid. Prices exclude taxes. Cancel at any time; the plan runs to the end of the paid month.`,
      },
      {
        heading: 'AWS charges are separate',
        text: 'AWS bills the resources, data transfer and services your approved plans use, to your own AWS account. Each plan shows an estimated monthly range before you approve it. It is an estimate, not an invoice or a cap.',
      },
    ],
  },
  disconnect: {
    title: 'Disconnect and close a workspace',
    description: 'How to stop access and export or delete your DavDeploy data.',
    intro:
      'Tear down running AWS resources before removing access. Disconnecting an account or repository does not by itself delete resources or records.',
    sections: [
      {
        heading: 'Before disconnecting',
        text: 'Use the workspace’s teardown controls for resources you no longer need. Review the teardown result, any resources that remain and any final database snapshot you chose to keep. AWS keeps billing for resources left in your account.',
      },
      {
        heading: 'Remove access',
        text: 'Uninstall the DavDeploy GitHub App, or remove repositories from it, in your GitHub settings; DavDeploy loses access immediately. To revoke AWS access, delete the DavDeploy connection role stack once no deployment or teardown depends on it.',
      },
      {
        heading: 'Export or delete your data',
        text: `Request an export or deletion from your workspace settings, or email ${supportEmail}. We complete deletion within 30 days, as described in the Privacy Policy, and confirm in writing.`,
      },
    ],
  },
  faq: {
    title: 'Frequently asked questions',
    description: 'Answers about supported applications, approvals, AWS access and cost.',
    intro:
      'DavDeploy is for small software teams that want their application in their own AWS account and do not have a dedicated DevOps engineer.',
    sections: [
      {
        heading: 'Which cloud does it support?',
        text: 'AWS. Other providers are not available for deployments today.',
      },
      {
        heading: 'Does DavDeploy need my cloud keys?',
        text: 'No. You connect an AWS account by installing a role stack in that account. DavDeploy checks the role’s permissions and asks for approval before applying a saved plan.',
      },
      {
        heading: 'Can AI deploy without me?',
        text: 'No. The model proposes a plan, deterministic checks validate it, and an authorized workspace member approves the exact plan before it is applied.',
      },
      {
        heading: 'Can I use it from Claude, Codex or another AI app?',
        text: 'Yes. Your AI app can read your projects, create plans and, if you allow it, deploy a plan you have already approved. It can never approve a plan, see a secret’s value or remove an AWS account. There is a command line too. Sign in and open Agents and CLI to connect them.',
      },
      {
        heading: 'Why not use a hosted app platform?',
        text: 'If a managed platform meets your needs, it may be simpler. DavDeploy is for teams that need the workload in their own AWS account, with a cost and approval review before every change.',
      },
      {
        heading: 'What applications work?',
        text: 'Repositories with a root Dockerfile, a supported Python Lambda entry point, a root static index.html, or a root package.json with a build script. Nested monorepos and other runtimes are not supported yet.',
      },
      {
        heading: 'Will a budget alert stop AWS resources?',
        text: 'No. AWS budget notifications alert you; they do not stop a workload. The estimate is not a cap on your AWS bill either.',
      },
      {
        heading: 'How much does it cost?',
        text: 'A 14-day free trial, then US$49 or US$149 per workspace per month. See Pricing. AWS charges are billed by AWS.',
      },
    ],
  },
  support: {
    title: 'Support',
    description: 'How to contact DavDeploy and what to include.',
    intro:
      'Email is the support channel. Trial and Starter workspaces get a reply within two business days, and Team workspaces within one. No general service-level commitment is published. Current service health is on the Status page.',
    sections: [
      {
        heading: 'Contact',
        text: `Email ${supportEmail} with the workspace name, project, approximate time and the run or plan reference shown. Include the step you were on and the message shown so we can find the right records.`,
      },
      {
        heading: 'Protect your account',
        text: 'Never email passwords, authenticator codes, AWS access keys, private keys, GitHub tokens, database passwords or production customer data. DavDeploy support will never ask for them.',
      },
      {
        heading: 'Urgent security issue',
        text: 'Use the subject “Security report” and describe the affected workspace and time. Do not attach exploit payloads or sensitive data.',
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
        {page.updated ? (
          <p className="ac3-customer-info-updated">Last updated {page.updated}</p>
        ) : null}
        <p className="ac3-intro">{page.intro}</p>
        {page.plans ? (
          <ul className="ac3-price-grid" aria-label="Plans and prices">
            {page.plans.map((plan) => (
              <li key={plan.name}>
                <h2>{plan.name}</h2>
                <p className="ac3-price">
                  <strong>{plan.price}</strong> <span>{plan.period}</span>
                </p>
                <p>{plan.text}</p>
                <ul>
                  {plan.includes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : null}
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
