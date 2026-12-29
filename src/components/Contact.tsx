import { useState } from 'react';
import { Github, Linkedin, Mail, Send } from 'lucide-react';
import { profile } from '../data/content';
import Section from './Section';

type Status = 'idle' | 'sending' | 'sent' | 'error';

const Contact = ({ active }: { active: boolean }) => {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [status, setStatus] = useState<Status>('idle');
  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const button = e.currentTarget.querySelector('button[type="submit"]');
    setStatus('sending');
    window.dispatchEvent(new CustomEvent('message-transmit')); // antenna starts transmitting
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
      window.dispatchEvent(new CustomEvent('message-sent', { detail: { el: button } }));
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
    <Section id="contact" wp={6} total={6} title="Contact" active={active}>
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.2fr_1fr]">
        <form onSubmit={submit} className="hud space-y-5 border border-line bg-panel p-6 md:p-8">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-mute">Name</span>
              <input className="field" name="name" autoComplete="name" required value={form.name} onChange={change} />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-mute">Email</span>
              <input className="field" type="email" name="email" autoComplete="email" required value={form.email} onChange={change} />
            </label>
          </div>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-mute">Message</span>
            <textarea className="field resize-y" name="message" rows={6} required value={form.message} onChange={change} />
          </label>
          <button type="submit" disabled={status === 'sending'} className="btn-primary w-full disabled:opacity-60 sm:w-auto">
            <Send className="size-5" aria-hidden /> {status === 'sending' ? 'Sending…' : 'Send message'}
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
        <div className="flex flex-col">
          <p className="max-w-[45ch] text-lg leading-relaxed text-ink/85">
            For roles, projects or questions about my work, email is the fastest way to reach me.
          </p>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {links.map(({ label, value, href, Icon }) => (
              <li key={label}>
                <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="group flex items-center gap-4 py-4 hover:text-signal">
                  <Icon className="size-5 shrink-0 text-mute group-hover:text-signal" aria-hidden />
                  <span className="w-24 shrink-0 font-display text-lg font-semibold uppercase">{label}</span>
                  <span className="truncate text-ink/75 group-hover:text-signal">{value}</span>
                </a>
              </li>
            ))}
          </ul>
          <div data-bay="antenna" aria-hidden className="mt-auto hidden h-44 lg:block" />
        </div>
      </div>
    </Section>
  );
};
export default Contact;
