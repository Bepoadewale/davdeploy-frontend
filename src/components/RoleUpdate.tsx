import type { RoleUpdate } from '../api/contracts';

/**
 * The one CloudFormation stack update that brings a connection's AWS access up to
 * date. Every other stack parameter keeps its current value.
 */
export function RoleUpdateInstructions({ update }: { update: RoleUpdate }) {
  const parameters = Object.entries(update.parameters ?? {});
  return (
    <p>
      In AWS CloudFormation, update the stack{' '}
      <a
        href={`https://console.aws.amazon.com/cloudformation/home#/stacks?filteringText=${encodeURIComponent(update.stack_name)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        {update.stack_name}
      </a>{' '}
      with this template: <code>{update.template_url}</code>
      {parameters.length ? (
        <>
          , and set{' '}
          {parameters.map(([name, value], index) => (
            <span key={name}>
              {index ? ', ' : null}
              <code>{name}</code> to <code>{value}</code>
            </span>
          ))}
        </>
      ) : null}
      . Keep every other parameter as it is. Then check again.
    </p>
  );
}
