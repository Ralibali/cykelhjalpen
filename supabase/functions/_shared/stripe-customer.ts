import type Stripe from "https://esm.sh/stripe@18.5.0";

const application = "cykelhjalpen";

export async function verifyBillingCustomer(stripe: Stripe, id: string, userId: string) {
  const customer = await stripe.customers.retrieve(id);
  if (customer.deleted || customer.metadata.user_id !== userId ||
      (customer.metadata.application && customer.metadata.application !== application)) {
    throw new Error("Kundkopplingen behöver verifieras av support.");
  }
  return customer.id;
}

export async function newBillingCustomer(stripe: Stripe, id: string, email: string) {
  return await stripe.customers.create({ email, metadata: { application, user_id: id } },
    { idempotencyKey: `${application}:customer:${id}` });
}

export async function activePlan(stripe: Stripe, customer: string, prices: Set<string>) {
  for await (const subscription of stripe.subscriptions.list({ customer, status: "all", limit: 100 })) {
    if ((subscription.status === "active" || subscription.status === "trialing") &&
        subscription.items.data.some(item => prices.has(item.price.id))) return subscription;
  }
  return null;
}
