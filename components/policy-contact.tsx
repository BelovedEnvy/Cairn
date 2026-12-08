export function PolicyContact() {
  const operator = process.env.CAIRN_OPERATOR_NAME?.trim();
  const email = process.env.CAIRN_CONTACT_EMAIL?.trim();
  if (!operator || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return <section className="clinical-stack">
    <h2>Who runs Cairn</h2>
    <p>{operator}. For questions about Cairn or your data, email <a className="cairn-link" href={`mailto:${email}`}>{email}</a>.</p>
  </section>;
}
