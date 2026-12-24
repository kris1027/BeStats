import { UNDO_TOAST_MS } from "@bestats/core/tracking/messages";
import {
  createContext,
  type PropsWithChildren,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Pressable,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { XIcon } from "@/ui/icons";
import { LiquidSurface } from "@/ui/native/liquid-surface";
import { Text } from "@/ui/text";
import { tokenColor } from "@/ui/theme/token-vars";

/** How long a toast with no action stays up. */
const PLAIN_TOAST_MS = 4_000;

/** The most toasts on screen at once; a new one past it drops the oldest. */
const MAX_TOASTS = 3;

/** Room for the native tab bar under the toast. */
const TAB_BAR_HEIGHT = 56;

type ToastAction = {
  label: string;
  /** Runs the action; the toast stays, without its action, until it settles. */
  onPress: () => void;
};

type Toast = {
  /**
   * The control the toast speaks for. A new toast with the same id replaces
   * the old one; toasts with other ids, or none, stack beside it.
   */
  id?: string;
  message: string;
  tone?: "info" | "error";
  action?: ToastAction;
};

type ShownToast = Toast & { key: number; busy: boolean };

type ToastApi = {
  /** Shows a toast, replacing the one with the same `id`. Returns its key. */
  show: (toast: Toast) => number;
  /** Turns the toast's action off while it runs, so it cannot run twice. */
  busy: (key: number) => void;
  /** Closes the toast with this key or `id`, if it is still on screen. */
  dismiss: (which: number | string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

/**
 * The app's toasts (prompts/mobile-title-tracking.md at v0.0.105, decision 3): glass
 * plates above the tab bar, each with one line and at most one action, Undo
 * after a write that removed something, or none for a failed write. Each
 * control keeps one toast of its own, replaced rather than stacked by its
 * next one, as the web keys its toasts; another control's toast stacks
 * beside it, so a later failure never wipes a pending Undo. One with Undo
 * stays `UNDO_TOAST_MS`, the web's duration, so a screen reader user can
 * reach it; each is announced, so a failure is never silent (AGENTS.md
 * sections 3 and 11).
 */
export function ToastProvider({ children }: PropsWithChildren) {
  const [toasts, setToasts] = useState<ShownToast[]>([]);
  const next = useRef(0);

  const show = (value: Toast) => {
    next.current += 1;
    const key = next.current;
    setToasts((current) => {
      const others =
        value.id === undefined
          ? current
          : current.filter((toast) => toast.id !== value.id);
      return [...others, { ...value, key, busy: false }].slice(-MAX_TOASTS);
    });
    AccessibilityInfo.announceForAccessibility(value.message);
    return key;
  };
  const busy = (key: number) => {
    setToasts((current) =>
      current.map((toast) =>
        toast.key === key ? { ...toast, busy: true } : toast,
      ),
    );
  };
  const dismiss = (which: number | string) => {
    setToasts((current) =>
      current.filter((toast) => toast.key !== which && toast.id !== which),
    );
  };
  // React Compiler keeps `api` the same object across renders, so the
  // screens that read it do not render again when a toast changes.
  const api = { show, busy, dismiss };

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toasts.length > 0 ? (
        <ToastStack toasts={toasts} dismiss={dismiss} />
      ) : null}
    </ToastContext.Provider>
  );
}

function ToastStack({
  toasts,
  dismiss,
}: {
  toasts: ShownToast[];
  dismiss: (key: number) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 gap-2 px-4"
      style={{ bottom: insets.bottom + TAB_BAR_HEIGHT + 8 }}
    >
      {toasts.map((toast) => (
        <TimedToast key={toast.key} toast={toast} dismiss={dismiss} />
      ))}
    </View>
  );
}

/**
 * One toast with its own timer. A running action holds the timer off, and so
 * does a finger on the action: the toast would otherwise close under a press
 * that began before its deadline, and the Undo would be lost without a word.
 * Letting go resumes the time that was left, as the web's toasts resume
 * after a hover (AGENTS.md section 11: never a silent failure).
 */
function TimedToast({
  toast,
  dismiss,
}: {
  toast: ShownToast;
  dismiss: (key: number) => void;
}) {
  const [held, setHeld] = useState(false);
  const left = useRef(toast.action ? UNDO_TOAST_MS : PLAIN_TOAST_MS);
  useEffect(() => {
    if (toast.busy || held) return;
    const started = Date.now();
    const timer = setTimeout(() => dismiss(toast.key), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [toast, held, dismiss]);
  return (
    <ToastView
      toast={toast}
      onHold={setHeld}
      onClose={() => dismiss(toast.key)}
    />
  );
}

function ToastView({
  toast,
  onHold,
  onClose,
}: {
  toast: ShownToast;
  onHold: (held: boolean) => void;
  onClose: () => void;
}) {
  return (
    // Liquid Glass tinted the floating plate's dark, so its text keeps
    // its contrast over artwork (prompts/mobile-native-segmented-switch.md at v0.0.105,
    // part 2, decision 13).
    <LiquidSurface
      plate="float"
      tint={tokenColor("color-glass-plate-sheet")}
      shadow
      radius={16}
      accessibilityRole={toast.tone === "error" ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-2 py-1 pl-4 pr-1"
    >
      <Text
        className={`flex-1 py-2 ${
          toast.tone === "error" ? "text-destructive" : "text-foreground"
        }`}
      >
        {toast.message}
      </Text>
      {toast.busy ? (
        <ActivityIndicator
          accessibilityLabel="Working"
          color={tokenColor("color-foreground")}
          className="min-h-11 min-w-11"
        />
      ) : toast.action ? (
        <Pressable
          accessibilityRole="button"
          onPressIn={() => onHold(true)}
          onPressOut={() => onHold(false)}
          onPress={toast.action.onPress}
          className="min-h-11 min-w-11 items-center justify-center rounded-full px-3"
        >
          <Text className="font-semibold text-primary">
            {toast.action.label}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        className="min-h-11 min-w-11 items-center justify-center"
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <XIcon size={18} color={tokenColor("color-text-secondary")} />
        </View>
      </Pressable>
    </LiquidSurface>
  );
}

/**
 * The toasts of the nearest `ToastProvider`, the one way a screen reports a
 * write's outcome, so no failure is silent (AGENTS.md section 11).
 */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast needs a ToastProvider above it");
  return api;
}
