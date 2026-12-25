import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Page } from '../components/ui';
import { NotFound } from './NotFound';

const TOPICS: Record<string, [string, ReactNode]> = {
  payments: ['Payments', <>
    <p>Dragon Market doesn’t take, hold, guarantee or refund money. After a seller accepts your request, you agree on a method and pay them directly.</p>
    <p>“Paid” means the seller said they received the money. Dragon Market never checks a payment itself.</p>
    <p>Before you pay, look at the store’s reviews and completed orders. For a first purchase, paying at pickup is the safest choice. Never share a PIN, password or one-time code.</p></>],
  'food-safety': ['Food safety', <>
    <h2>For sellers</h2>
    <p>List every allergen. Give a best-before date for anything that spoils, and say how to store it. Keep cold food cold and hot food hot until handover. You’re responsible for any permit your food needs, such as PIRT, BPOM registration or halal certification.</p>
    <h2>For buyers</h2>
    <p>If you have an allergy, ask the seller before you order, even when the listing looks safe. Dietary labels and registration numbers are the seller’s own statements. Dragon Market hasn’t verified them.</p>
    <p>If food looks, smells or tastes wrong, don’t eat it, and report the listing.</p></>],
  rules: ['Prohibited items', <>
    <p>These can’t be sold here:</p>
    <ul className="list-disc space-y-1.5 pl-5">{['Illegal drugs, prescription medicine, tobacco, vapes and alcohol', 'Weapons, ammunition, explosives and fireworks', 'Counterfeit, stolen or recalled goods', 'Live animals and protected wildlife products', 'Adult content and services', 'Expired, spoiled or unlabelled food, and food with undeclared allergens', 'Food or cosmetics that make medical claims', 'Personal data, accounts and ID documents'].map((x) => <li key={x}>{x}</li>)}</ul>
    <p>Report anything that breaks these rules from its listing page. Administrators can remove listings and suspend accounts.</p></>],
  privacy: ['Privacy', <>
    <p>Your name, username, area, picture, store and listings are public. Your email address is never shown to other people; administrators who handle accounts can see it.</p>
    <p>Orders are visible to the buyer, the seller and support administrators. Messages are visible to the two people in the conversation. If someone reports a message, moderators see that one message.</p>
    <p>Your cart, saved products and blocked people are private to you.</p></>],
};
export function HelpPage() {
  const topic = TOPICS[useParams().topic ?? ''];
  return topic ? <Page title={topic[0]}><div className="grid max-w-[68ch] gap-4">{topic[1]}</div></Page> : <NotFound />;
}
