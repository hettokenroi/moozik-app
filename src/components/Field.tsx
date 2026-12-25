import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Field({ label, error, hint, type = 'text', ...rest }: Props) {
  const id = useId();
  const [show, setShow] = useState(false);
  const secret = type === 'password';
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input id={id} type={secret && show ? 'text' : type} aria-invalid={!!error} aria-describedby={note ? `${id}-note` : undefined} {...rest} />
        {secret && (
          <button type="button" className="icon" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
            {show ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {note && <p id={`${id}-note`} className={error ? 'error' : 'hint'} role={error ? 'alert' : undefined}>{note}</p>}
    </div>
  );
}
