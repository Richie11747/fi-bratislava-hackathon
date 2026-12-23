"use client";

import {
  cloneElement,
  createContext,
  isValidElement,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useRef,
} from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { initialActionState, type ActionState } from "@/lib/actions/result";
import { cn } from "@/lib/utils";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;
type Variant = "default" | "outline" | "secondary" | "ghost" | "destructive";

const FormStateContext = createContext<{ state: ActionState; pending: boolean }>({
  state: initialActionState,
  pending: false,
});

/**
 * The one form wrapper used across the app: runs a server action, shows its message and per-field errors.
 * Submits via startTransition (not the form `action` prop) so React does not reset inputs on validation errors.
 */
export function ActionForm({
  action,
  children,
  submitLabel = "Uložiť",
  pendingLabel = "Ukladám…",
  variant = "default",
  size = "default",
  confirm,
  resetOnSuccess = false,
  hideSubmit = false,
  ariaLabel,
  quiet = false,
  className,
}: {
  action: Action;
  children?: React.ReactNode;
  submitLabel?: string;
  pendingLabel?: string;
  variant?: Variant;
  size?: "default" | "sm" | "lg";
  confirm?: string;
  resetOnSuccess?: boolean;
  hideSubmit?: boolean;
  /** accessible name of the submit button when its text alone says too little (e.g. an arrow) */
  ariaLabel?: string;
  /** show only errors, no success line (small inline buttons whose effect is visible anyway) */
  quiet?: boolean;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const fd = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.name) fd.set(submitter.name, submitter.value);
    startTransition(() => formAction(fd));
  }

  return (
    <form
      ref={ref}
      // Before hydration the form still posts to the server action (never a GET that would put values in the URL).
      // Forms with a confirm dialog only work once hydrated, so they get no pre-hydration action.
      action={confirm ? undefined : formAction}
      method={confirm ? "post" : undefined}
      onSubmit={onSubmit}
      aria-busy={pending}
      className={cn("flex flex-col gap-4", className)}
      noValidate
    >
      <FormStateContext.Provider value={{ state, pending }}>
        <fieldset disabled={pending} className="contents">
          {children}
          {!hideSubmit && (
            <div>
              <Button type="submit" variant={variant} size={size} aria-label={ariaLabel}>
                {pending ? pendingLabel : submitLabel}
              </Button>
            </div>
          )}
        </fieldset>
        <FormMessage quiet={quiet} />
      </FormStateContext.Provider>
    </form>
  );
}

const ErrorIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    className="size-3.5 shrink-0"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6M12 16.5v.5" />
  </svg>
);

const CheckIcon = () => (
  <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0">
    <path d="M2 7.5l3.2 3L12 3.5" fill="none" stroke="currentColor" strokeWidth="2" />
  </svg>
);

/** Result of the last submit: green block with a check, or a red line with an icon. */
function FormMessage({ quiet }: { quiet: boolean }) {
  const { state } = useContext(FormStateContext);
  if (!state.message || (quiet && state.ok)) return null;
  return state.ok ? (
    <p
      role="status"
      className="flex w-fit animate-rise items-center gap-2.5 rounded-xl bg-spark-soft px-3.5 py-2.5 text-sm font-semibold text-spark-soft-foreground"
    >
      <CheckIcon />
      {state.message}
    </p>
  ) : (
    <p role="alert" className="flex items-center gap-2 text-sm font-semibold text-destructive">
      <ErrorIcon />
      {state.message}
    </p>
  );
}

export function FieldError({ name }: { name: string }) {
  const { state } = useContext(FormStateContext);
  const error = state.errors?.[name];
  return error ? (
    <p id={`${name}-error`} className="flex items-center gap-1.5 text-[13px] font-semibold text-destructive">
      <ErrorIcon />
      {error}
    </p>
  ) : null;
}

type FieldAria = { "aria-invalid"?: boolean; "aria-describedby"?: string };
const FieldAriaContext = createContext<FieldAria>({});

/**
 * For controls that are client components inside <Field>: React may hand them to Field not loaded yet,
 * so they can't be cloned with the aria attributes and take them from here.
 */
export const useFieldAria = () => useContext(FieldAriaContext);

/** Label + control + hint + inline error. Wires aria-invalid / aria-describedby onto the control. */
export function Field({
  label,
  name,
  id,
  hint,
  children,
  className,
}: {
  label: string;
  name: string;
  /** id of the control when it differs from name (several forms on one page) */
  id?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const { state } = useContext(FormStateContext);
  const error = state.errors?.[name];
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  const aria: FieldAria = { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy };
  const control = isValidElement<Record<string, unknown>>(children) ? cloneElement(children, aria) : children;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id ?? name}>{label}</Label>
      <FieldAriaContext.Provider value={aria}>{control}</FieldAriaContext.Provider>
      {hint && !error && (
        <p id={`${name}-hint`} className="text-[13px] text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError name={name} />
    </div>
  );
}

/** Submit button carrying its own name/value (e.g. intent=submit) for forms with several actions. */
export function IntentButton({
  name = "intent",
  value,
  children,
  variant = "default",
  size = "default",
  className,
}: {
  name?: string;
  value: string;
  children: React.ReactNode;
  variant?: Variant;
  size?: "default" | "sm" | "lg";
  className?: string;
}) {
  return (
    <Button type="submit" name={name} value={value} variant={variant} size={size} className={className}>
      {children}
    </Button>
  );
}
