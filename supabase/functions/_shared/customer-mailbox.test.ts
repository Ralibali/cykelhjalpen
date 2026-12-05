import { mailboxLink, verifiedMailbox } from './customer-mailbox.ts';

Deno.test('mailbox links require the corresponding delivered proof and case', async () => {
  const link = new URL(await mailboxLink('https://cykelhjalpen.se/mitt-arende/test', 'case-a', 'Owner@example.test', 'local test secret'));
  const proof = new URLSearchParams(link.hash.slice(1)).get('mailbox')!;
  if (!await verifiedMailbox(proof, 'case-a', 'owner@example.test', 'local test secret')) throw new Error('valid link rejected');
  if (await verifiedMailbox(undefined, 'case-a', 'owner@example.test', 'local test secret')) throw new Error('receipt alone accepted');
  if (await verifiedMailbox(proof, 'case-b', 'owner@example.test', 'local test secret')) throw new Error('unrelated case accepted');
  if (await verifiedMailbox(proof, 'case-a', 'other@example.test', 'local test secret')) throw new Error('unrelated mailbox accepted');
});
