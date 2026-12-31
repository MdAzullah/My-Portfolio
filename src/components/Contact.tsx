import { useState } from 'react';
import { ArrowUpRight, Github, Linkedin, Mail, Send } from 'lucide-react';
import { profile } from '../data/content';
import Section from './Section';

type Status = 'idle' | 'sending' | 'sent' | 'error';

const Contact = () => {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [status, setStatus] = useState<Status>('idle');
  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus('sending');
    const subject = `Portfolio message from ${form.name}`;
    const timeout = new AbortController();
    const timer = window.setTimeout(() => timeout.abort(), 15000); // slow networks: fail clearly instead of hanging
    try {
      // Web3Forms when a key is configured; otherwise FormSubmit (no key: the first message sends a one-time activation email)
      const res = profile.formKey
        ? await fetch('https://api.web3forms.com/submit', {
            method: 'POST',
            signal: timeout.signal,
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ access_key: profile.formKey, subject, ...form }),
          })
        : await fetch(`https://formsubmit.co/ajax/${profile.email}`, {
            method: 'POST',
            signal: timeout.signal,
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ ...form, _subject: subject, _template: 'table', _captcha: 'false' }),
          });
      const data = (await res.json()) as { success?: boolean | string };
      if (!res.ok || !(data.success === true || data.success === 'true')) throw new Error('send failed');
      setStatus('sent');
      setForm({ name: '', email: '', message: '' });
    } catch {
      setStatus('error'); // the visitor's text stays in the form
    } finally {
      clearTimeout(timer);
    }
  };

  const links = [
    { label: 'Email', value: profile.email, href: `mailto:${profile.email}`, Icon: Mail },
    { label: 'LinkedIn', value: 'mohammed-azizullah', href: profile.linkedin, Icon: Linkedin },
    { label: 'GitHub', value: 'MdAzullah', href: profile.github, Icon: Github },
  ];

  return (
    <Section id="contact" title="Contact">
      <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-[1.2fr_1fr]">
        <form onSubmit={submit} className="space-y-4 rounded-card bg-white p-5 md:p-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-mute">Name</span>
              <input className="field" name="name" autoComplete="name" required value={form.name} onChange={change} />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-mute">Email</span>
              <input className="field" type="email" name="email" autoComplete="email" required value={form.email} onChange={change} />
            </label>
          </div>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-mute">Message</span>
            <textarea className="field resize-y" name="message" rows={6} required value={form.message} onChange={change} />
          </label>
          <button type="submit" disabled={status === 'sending'} className="btn-primary w-full disabled:opacity-60 sm:w-auto">
            {status === 'sending' ? 'Sending…' : 'Send message'} <Send className="size-5" aria-hidden />
          </button>
          <p role="status" className={`min-h-[1.5rem] text-sm ${status === 'sent' ? 'font-semibold text-ok' : status === 'error' ? 'text-signal' : 'text-mute'}`}>
            {status === 'sent' && 'Message sent. I’ll reply by email.'}
            {status === 'error' && (
              <>
                Couldn’t send. Your message is still here: try again, or{' '}
                <a className="underline" href={`mailto:${profile.email}?subject=${encodeURIComponent(`Portfolio message from ${form.name}`)}&body=${encodeURIComponent(form.message)}`}>email it to me</a>.
              </>
            )}
          </p>
        </form>
        <div className="flex min-w-0 flex-col rounded-card bg-ink p-6 text-ground md:p-8">
          <p className="max-w-[24ch] text-2xl font-medium leading-[1.2] tracking-[-0.03em] md:text-4xl md:leading-[1.15]">
            For roles, projects or questions about my work, email is the fastest way to reach me.
          </p>
          <ul className="mt-10 grid grid-cols-1 gap-2 lg:mt-auto lg:pt-10">
            {links.map(({ label, value, href, Icon }) => (
              <li key={label}>
                <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="group flex items-center gap-4 rounded-2xl bg-white/[0.07] p-3 pr-5 transition-colors hover:bg-safety hover:text-ink">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 group-hover:bg-ink group-hover:text-white"><Icon className="size-5" aria-hidden /></span>
                  <span className="min-w-0"><span className="block font-medium leading-tight">{label}</span><span className="block truncate text-sm text-ground/70 group-hover:text-ink">{value}</span></span>
                  <ArrowUpRight className="ml-auto size-5 shrink-0" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
};
export default Contact;
