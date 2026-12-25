// The tests run as a current iPhone, where the state panels are the system's
// `ContentUnavailableView` (iOS 17 and later); React Native's Jest preset
// leaves the version unset.
Object.defineProperty(require("react-native").Platform, "Version", {
  configurable: true,
  get: () => "27.2",
});
// FlashList measures its window and cells natively, which Jest cannot. This
// is the library's own `jestSetup` stand in (a 400 by 900 window, 100 point
// cells), written with plain functions so a test's `jest.resetAllMocks()`
// cannot wipe the sizes and leave every list unmeasured.
jest.mock("@shopify/flash-list/dist/recyclerview/utils/measureLayout", () => {
  const size = { x: 0, y: 0, width: 400, height: 900 };
  return {
    ...jest.requireActual(
      "@shopify/flash-list/dist/recyclerview/utils/measureLayout",
    ),
    measureParentSize: () => size,
    measureFirstChildLayout: () => size,
    measureItemLayout: () => ({ x: 0, y: 0, width: 100, height: 100 }),
  };
});
// Native modules have no implementation under Jest; these are the libraries'
// own in memory stand ins.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("@react-native-community/netinfo", () =>
  require("@react-native-community/netinfo/jest/netinfo-mock"),
);
// Reanimated and its worklets runtime have no native side under Jest, and
// their own mocks load it anyway, so tests use a small stand in that keeps
// animation durations (src/test-utils/reanimated-mock.ts).
jest.mock("react-native-reanimated", () =>
  require("./src/test-utils/reanimated-mock"),
);
// Gesture Handler's swipe runs on Reanimated, which is stubbed above, so the
// root view is a plain view and the swipeable renders its row with its
// actions beside it, letting a test press the revealed action
// (src/features/titles/swipe-row.tsx).
jest.mock("react-native-gesture-handler", () => {
  const { View } = require("react-native");
  return {
    GestureHandlerRootView: View,
  };
});
jest.mock("react-native-gesture-handler/ReanimatedSwipeable", () => {
  const { View } = require("react-native");
  const React = require("react");
  return {
    __esModule: true,
    default: ({
      children,
      renderRightActions,
    }: {
      children: unknown;
      renderRightActions?: (...args: unknown[]) => unknown;
    }) =>
      React.createElement(
        View,
        null,
        children,
        renderRightActions?.(
          { value: 1 },
          { value: 0 },
          {
            close: () => {},
          },
        ),
      ),
  };
});
jest.mock("react-native-worklets", () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
    fn(...args),
}));
// Expo Router's link preview and menu are native iOS views Jest does not
// have, and without them a `Link` with `Link.Menu` renders nothing. The
// stand in draws the link's trigger and leaves the menu and preview out, so
// a card's actions are tested through its screen reader actions
// (prompts/mobile-look-card-actions.md at v0.0.105).
jest.mock("expo-router/build/link/preview/native", () => {
  const actual = jest.requireActual("expo-router/build/link/preview/native");
  const React = require("react");
  return {
    ...actual,
    NativeLinkPreview: ({ children }: { children?: unknown }) =>
      React.createElement(React.Fragment, null, children),
    NativeLinkPreviewAction: () => null,
    NativeLinkPreviewContent: () => null,
  };
});
// Liquid Glass is a native view. It reports itself unavailable, so plates
// take the `GlassPlate` path unless a test says otherwise
// (prompts/mobile-media-switch-glass.md at v0.0.105).
jest.mock("expo-glass-effect", () => {
  const { View } = require("react-native");
  return {
    GlassView: View,
    GlassContainer: View,
    isLiquidGlassAvailable: jest.fn(() => false),
    isGlassEffectAPIAvailable: jest.fn(() => false),
  };
});
// SwiftUI views are native. The stand ins draw them as plain views: the
// segmented picker's tagged `Text`s as pressable tabs with their selected
// state, a `Button` as a pressable named by its `accessibilityLabel`
// modifier or label, disabled and selected from its modifiers, and a
// `BottomSheet`'s content only while it is presented, so a test drives each
// as a user would (the system's own announcements are checked with
// VoiceOver in the simulator; prompts/mobile-native-segmented-switch.md at v0.0.105).
jest.mock("@expo/ui/swift-ui", () => {
  const React = require("react");
  const { Pressable, Text, View } = require("react-native");
  const PickerContext = React.createContext(null);
  const DialogContext = React.createContext(null);
  const MenuContext = React.createContext(null);
  function MockTextField({
    ref,
    text,
    placeholder,
    onTextChange,
    onSubmit,
    modifiers,
    secure,
    autoFocus,
    onFocusChange,
  }: {
    ref?: { current: unknown };
    text?: {
      get: () => string;
      subscribe: (listener: (mockValue: string) => void) => () => void;
    };
    placeholder?: string;
    onTextChange?: (text: string) => void;
    onSubmit?: () => void;
    modifiers?: MockModifier[];
    secure?: boolean;
    autoFocus?: boolean;
    onFocusChange?: (focused: boolean) => void;
  }) {
    const { TextInput } = require("react-native");
    const [value, setValue] = React.useState(() => text?.get() ?? "");
    React.useEffect(() => text?.subscribe(setValue), [text]);
    React.useImperativeHandle(ref, () => ({
      setText: async (text: string) => setValue(text),
      clear: async () => setValue(""),
      focus: async () => {},
      blur: async () => {},
    }));
    const disabled = Boolean(read(modifiers, "disabled"));
    return React.createElement(TextInput, {
      accessibilityLabel: read(modifiers, "accessibilityLabel"),
      accessibilityHint: read(modifiers, "accessibilityHint"),
      secureTextEntry: Boolean(secure),
      autoFocus: Boolean(autoFocus),
      onFocus: () => onFocusChange?.(true),
      onBlur: () => onFocusChange?.(false),
      placeholder,
      value,
      editable: !disabled,
      onChangeText: (text: string) => {
        setValue(text);
        onTextChange?.(text);
      },
      onSubmitEditing: read(modifiers, "onSubmit") ?? onSubmit,
    });
  }

  type MockModifier = Record<string, unknown>;
  const read = (modifiers: MockModifier[] | undefined, key: string) =>
    modifiers?.find((modifier) => key in modifier)?.[key];
  const Box = ({ children }: { children?: unknown }) =>
    React.createElement(View, null, children);
  const Grid = Box as typeof Box & { Row: typeof Box };
  Grid.Row = Box;
  return {
    Host: Box,
    VStack: Box,
    HStack: Box,
    Grid,
    Spacer: () => null,
    Divider: () => null,
    Image: () => null,
    RNHostView: ({ children }: { children?: unknown }) =>
      React.createElement(React.Fragment, null, children),
    Form: Box,
    Section: ({
      title,
      footer,
      children,
    }: {
      title?: string;
      footer?: unknown;
      children?: unknown;
    }) =>
      React.createElement(
        View,
        null,
        title
          ? React.createElement(Text, { accessibilityRole: "header" }, title)
          : null,
        children,
        footer ?? null,
      ),
    ProgressView: ({ modifiers }: { modifiers?: MockModifier[] }) => {
      const { ActivityIndicator } = require("react-native");
      return React.createElement(ActivityIndicator, {
        accessibilityLabel: read(modifiers, "accessibilityLabel"),
      });
    },
    Toggle: ({
      label,
      isOn,
      onIsOnChange,
      modifiers,
    }: {
      label?: string;
      isOn?: boolean;
      onIsOnChange?: (next: boolean) => void;
      modifiers?: MockModifier[];
    }) => {
      const disabled = Boolean(read(modifiers, "disabled"));
      return React.createElement(
        Pressable,
        {
          accessibilityRole: "checkbox",
          accessibilityLabel: label,
          accessibilityState: { checked: Boolean(isOn), disabled },
          disabled,
          onPress: () => onIsOnChange?.(!isOn),
        },
        React.createElement(Text, null, label),
      );
    },
    useNativeState: (initial: unknown) => {
      const [state] = React.useState(() => {
        const listeners = new Set<(mockValue: unknown) => void>();
        let current = initial;
        return {
          get: () => current,
          set: (next: unknown) => {
            current = next;
            for (const listener of listeners) listener(next);
          },
          subscribe: (listener: (mockValue: unknown) => void) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
        };
      });
      return state;
    },
    TextField: MockTextField,
    List: Box,
    // Swipe actions draw beside their row as plain buttons, marked by edge,
    // so a test presses one as a swipe would.
    SwipeActions: Object.assign(
      ({ children }: { children?: unknown }) =>
        React.createElement(View, null, children),
      {
        Actions: ({
          edge = "trailing",
          children,
        }: {
          edge?: string;
          children?: unknown;
        }) =>
          React.createElement(
            View,
            { testID: `swipe-actions-${edge}` },
            children,
          ),
      },
    ),
    // A tap on the button, named by its modifier, opens or closes the items.
    Menu: ({
      modifiers,
      children,
    }: {
      modifiers?: MockModifier[];
      children?: unknown;
    }) => {
      const [open, setOpen] = React.useState(false);
      return React.createElement(
        React.Fragment,
        null,
        React.createElement(Pressable, {
          accessibilityRole: "button",
          accessibilityLabel: read(modifiers, "accessibilityLabel"),
          onPress: () => setOpen(!open),
        }),
        open
          ? React.createElement(View, { accessibilityRole: "menu" }, children)
          : null,
      );
    },
    // A long press on the trigger opens the menu's items, as on a phone.
    ContextMenu: Object.assign(
      ({ children }: { children?: unknown }) => {
        const [open, setOpen] = React.useState(false);
        return React.createElement(
          MenuContext.Provider,
          { value: { open, setOpen } },
          children,
        );
      },
      {
        Trigger: ({ children }: { children?: unknown }) => {
          const menu = React.useContext(MenuContext);
          return React.createElement(
            Pressable,
            {
              testID: "context-menu-trigger",
              onLongPress: () => menu?.setOpen(true),
            },
            children,
          );
        },
        Items: ({ children }: { children?: unknown }) => {
          const menu = React.useContext(MenuContext);
          return menu?.open
            ? React.createElement(
                View,
                { accessible: true, accessibilityRole: "menu" },
                children,
              )
            : null;
        },
      },
    ),
    // A password field: the same stand in, its text hidden.
    SecureField: (props: Record<string, unknown>) =>
      React.createElement(MockTextField, { ...props, secure: true }),
    Label: ({ title }: { title?: string }) =>
      React.createElement(Text, null, title),
    // The system's confirmation dialog: its trigger always, its message and
    // actions only while presented; a cancel button closes it.
    ConfirmationDialog: Object.assign(
      ({
        title,
        isPresented,
        onIsPresentedChange,
        children,
      }: {
        title: string;
        isPresented?: boolean;
        onIsPresentedChange?: (next: boolean) => void;
        children?: unknown;
      }) =>
        React.createElement(
          DialogContext.Provider,
          { value: { isPresented, onIsPresentedChange, title } },
          children,
        ),
      {
        Trigger: ({ children }: { children?: unknown }) =>
          React.createElement(React.Fragment, null, children),
        Actions: ({ children }: { children?: unknown }) => {
          const dialog = React.useContext(DialogContext);
          return dialog?.isPresented
            ? React.createElement(
                View,
                {
                  accessibilityRole: "alert",
                  accessibilityLabel: dialog.title,
                },
                React.createElement(Text, null, dialog.title),
                children,
              )
            : null;
        },
        Message: ({ children }: { children?: unknown }) => {
          const dialog = React.useContext(DialogContext);
          return dialog?.isPresented
            ? React.createElement(View, null, children)
            : null;
        },
      },
    ),
    BottomSheet: ({
      isPresented,
      children,
    }: {
      isPresented: boolean;
      children?: unknown;
    }) => (isPresented ? React.createElement(View, null, children) : null),
    Button: ({
      label,
      role,
      onPress,
      modifiers,
      children,
    }: {
      label?: string;
      role?: string;
      onPress?: () => void;
      modifiers?: MockModifier[];
      children?: unknown;
    }) => {
      const disabled = Boolean(read(modifiers, "disabled"));
      const traits = (read(modifiers, "traits") as string[] | undefined) ?? [];
      const dialog = React.useContext(DialogContext);
      return React.createElement(
        Pressable,
        {
          accessibilityRole: traits.includes("isLink") ? "link" : "button",
          accessibilityLabel: read(modifiers, "accessibilityLabel") ?? label,
          accessibilityHint: read(modifiers, "accessibilityHint"),
          // Read by tests that check a button's colour (the personal cyan).
          tint: read(modifiers, "tint"),
          // Read by tests that check a button keeps its 44pt size.
          controlSize: read(modifiers, "controlSize"),
          accessibilityState: {
            disabled,
            selected: traits.includes("isSelected"),
          },
          disabled,
          onPress:
            role === "cancel" && dialog
              ? () => dialog.onIsPresentedChange?.(false)
              : onPress,
        },
        label ? React.createElement(Text, null, label) : children,
      );
    },
    // The system's empty and error view: its words as text and its actions
    // beside them (prompts/mobile-native-state-panel.md at v0.0.105, decision 7).
    ContentUnavailableView: ({
      title,
      description,
      actions,
    }: {
      title?: string;
      description?: string;
      actions?: unknown;
    }) => {
      // The native view keeps its last description when the prop goes away,
      // since a missing value never reaches a plain Swift `String` field.
      const kept = React.useRef("");
      if (description != null) kept.current = description;
      return React.createElement(
        View,
        null,
        title ? React.createElement(Text, null, title) : null,
        kept.current ? React.createElement(Text, null, kept.current) : null,
        actions ?? null,
      );
    },
    Picker: ({
      label,
      selection,
      onSelectionChange,
      children,
    }: {
      label?: string;
      selection?: unknown;
      onSelectionChange?: (next: unknown) => void;
      children: unknown;
    }) =>
      React.createElement(
        PickerContext.Provider,
        { value: { selection, onSelectionChange } },
        React.createElement(
          View,
          { accessibilityRole: "tablist", accessibilityLabel: label },
          children,
        ),
      ),
    Text: ({
      modifiers,
      children,
    }: {
      modifiers?: { tag?: unknown }[];
      children: unknown;
    }) => {
      const picker = React.useContext(PickerContext);
      const tagged = modifiers?.find((modifier) => "tag" in modifier);
      const traits = read(modifiers as MockModifier[], "traits") as
        | string[]
        | undefined;
      const label = React.createElement(
        Text,
        traits?.includes("isHeader") ? { accessibilityRole: "header" } : null,
        children,
      );
      if (!picker || !tagged) return label;
      return React.createElement(
        Pressable,
        {
          accessibilityRole: "tab",
          accessibilityState: { selected: picker.selection === tagged.tag },
          onPress: () => picker.onSelectionChange?.(tagged.tag),
        },
        label,
      );
    },
  };
});
jest.mock("@expo/ui/swift-ui/modifiers", () => ({
  tag: (value: unknown) => ({ tag: value }),
  accessibilityLabel: (value: string) => ({ accessibilityLabel: value }),
  accessibilityAddTraits: (traits: string[]) => ({ traits }),
  disabled: (value = true) => ({ disabled: value }),
  pickerStyle: () => ({}),
  controlSize: (size: string) => ({ controlSize: size }),
  dynamicTypeSize: () => ({}),
  buttonStyle: () => ({}),
  font: () => ({}),
  foregroundStyle: () => ({}),
  frame: () => ({}),
  padding: () => ({}),
  scrollContentBackground: () => ({}),
  accessibilityHint: (hint: string) => ({ accessibilityHint: hint }),
  autocorrectionDisabled: () => ({}),
  textInputAutocapitalization: () => ({}),
  onSubmit: (handler: () => void) => ({ onSubmit: handler }),
  tint: (color: unknown) => ({ tint: color }),
  keyboardType: () => ({}),
  background: () => ({}),
  listRowBackground: () => ({}),
  listRowInsets: () => ({}),
  listStyle: () => ({}),
  lineLimit: () => ({}),
  redacted: () => ({}),
  refreshable: () => ({}),
  accessibilityElement: () => ({}),
  accessibilityHidden: () => ({}),
  contentShape: () => ({}),
  shapes: { rectangle: () => ({}), roundedRectangle: () => ({}) },
  textContentType: () => ({}),
  submitLabel: () => ({}),
}));
// Material's dropdown menu (the Android card menu) is a native view. The
// stand in draws its items only while it is expanded, each a pressable
// `menuitem` with its disabled state, so a test opens and picks from it as a
// user would (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 7).
// The sheets' controls read their spoken name, picked state and row toggle
// from the `semantics`, `selectable` and `toggleable` modifiers, as TalkBack
// does, and the sheet draws a "Dismiss sheet" button standing in for back,
// a drag and a tap outside, which all call `onDismissRequest` (spec 0041).
jest.mock("@expo/ui/jetpack-compose", () => {
  const React = require("react");
  const { Pressable, Text, TextInput, View } = require("react-native");
  // The modifiers the stand ins read, as the modifiers mock below builds them.
  type MockModifier =
    | { $type: "semantics"; contentDescription?: string }
    | { $type: "selectable"; selected: boolean; handler: () => void }
    | {
        $type: "toggleable";
        value: boolean;
        handler: () => void;
        options?: { role?: string; enabled?: boolean };
      }
    | { $type?: undefined };
  const find = <T extends MockModifier["$type"]>(
    modifiers: MockModifier[] | undefined,
    type: T,
  ) =>
    modifiers?.find(
      (modifier): modifier is Extract<MockModifier, { $type: T }> =>
        modifier?.$type === type,
    );
  type MockChild = { type?: unknown; props?: Record<string, unknown> };
  // A child's own spoken description when it is a Compose text that has one.
  const textDescription = (child: MockChild) =>
    child.type === MockText
      ? find(child.props?.modifiers as MockModifier[] | undefined, "semantics")
          ?.contentDescription
      : undefined;
  const Slot = ({ children }: { children?: unknown }) =>
    React.createElement(React.Fragment, null, children);
  const Box = ({ children }: { children?: unknown }) =>
    React.createElement(View, null, children);
  const DropdownMenu = ({
    expanded,
    children,
  }: {
    expanded?: boolean;
    children?: unknown;
  }) => {
    const items = React.Children.toArray(children).filter(
      (child: { type?: unknown }) => child.type === Items,
    );
    const trigger = React.Children.toArray(children).filter(
      (child: { type?: unknown }) => child.type === DropdownMenu.Trigger,
    );
    return React.createElement(
      React.Fragment,
      null,
      trigger,
      expanded
        ? React.createElement(View, { accessibilityRole: "menu" }, items)
        : null,
    );
  };
  const Items = ({ children }: { children?: unknown }) => children;
  DropdownMenu.Trigger = Slot;
  DropdownMenu.Items = Items;
  const DropdownMenuItem = ({
    enabled = true,
    onClick,
    children,
  }: {
    enabled?: boolean;
    onClick?: () => void;
    children?: unknown;
  }) =>
    React.createElement(
      Pressable,
      {
        accessibilityRole: "menuitem",
        accessibilityState: { disabled: !enabled },
        disabled: !enabled,
        onPress: onClick,
      },
      children,
    );
  DropdownMenuItem.Text = Slot;
  // A Compose text speaks its `semantics` description in place of its words.
  const MockText = ({
    modifiers,
    children,
  }: {
    modifiers?: MockModifier[];
    children?: unknown;
  }) =>
    React.createElement(
      Text,
      {
        accessibilityLabel: find(modifiers, "semantics")?.contentDescription,
      },
      children,
    );
  // What TalkBack hears inside a control: each text's description, else its
  // words, in order.
  const spokenTexts = (children: unknown): string[] =>
    React.Children.toArray(children).flatMap((child: MockChild) => {
      if (typeof child === "string" || typeof child === "number")
        return [String(child)];
      if (!child?.props) return [];
      if (child.type === MockText) {
        return [
          textDescription(child) ??
            React.Children.toArray(child.props.children).join(""),
        ];
      }
      return spokenTexts(child.props.children);
    });
  // A control's name as Android exposes it: a `semantics` description on the
  // control lands on its own node beside the texts, so TalkBack reads both
  // ("Score The Matrix 8, 8", seen on the emulator, spec 0041 AC-7); a
  // description on the text replaces the text. Left unset when nothing has a
  // description, so the name is the plain text.
  const spokenName = (
    modifiers: MockModifier[] | undefined,
    children: unknown,
  ) => {
    const own = find(modifiers, "semantics")?.contentDescription;
    if (own === undefined && !hasDescribedText(children)) return undefined;
    return [own, ...spokenTexts(children)].filter(Boolean).join(", ");
  };
  const hasDescribedText = (children: unknown): boolean =>
    React.Children.toArray(children).some((child: MockChild) =>
      child?.props
        ? child.type === MockText
          ? textDescription(child) !== undefined
          : hasDescribedText(child.props.children)
        : false,
    );
  // Every Material button: named as TalkBack reads it (`spokenName`), picked
  // when `selectable` says so. `selectable` has no enabled switch, so its
  // handler still answers a tap on a disabled button, as Compose's own
  // clickable would (spec 0041, AC-4).
  const MockButton = ({
    enabled = true,
    onClick,
    modifiers,
    children,
  }: {
    enabled?: boolean;
    onClick?: () => void;
    modifiers?: MockModifier[];
    children?: unknown;
  }) => {
    const picked = find(modifiers, "selectable");
    return React.createElement(
      Pressable,
      {
        accessibilityRole: "button",
        accessibilityLabel: spokenName(modifiers, children),
        accessibilityState: {
          disabled: !enabled,
          ...(picked ? { selected: Boolean(picked.selected) } : {}),
        },
        disabled: !enabled && !picked,
        onPress: enabled ? onClick : picked?.handler,
      },
      children,
    );
  };
  const FilterChip = ({
    selected,
    enabled = true,
    onClick,
    modifiers,
    children,
  }: {
    selected?: boolean;
    enabled?: boolean;
    onClick?: () => void;
    modifiers?: MockModifier[];
    children?: unknown;
  }) =>
    React.createElement(
      Pressable,
      {
        accessibilityRole: "checkbox",
        accessibilityLabel: spokenName(modifiers, children),
        accessibilityState: { checked: Boolean(selected), disabled: !enabled },
        disabled: !enabled,
        onPress: onClick,
      },
      children,
    );
  FilterChip.Label = Slot;
  // A row a `toggleable` modifier makes one checkbox, its text the name.
  const ListItem = ({
    modifiers,
    children,
  }: {
    modifiers?: MockModifier[];
    children?: unknown;
  }) => {
    const toggle = find(modifiers, "toggleable");
    if (!toggle) return React.createElement(View, null, children);
    const enabled = toggle.options?.enabled !== false;
    return React.createElement(
      Pressable,
      {
        accessibilityRole: toggle.options?.role,
        accessibilityState: {
          checked: Boolean(toggle.value),
          disabled: !enabled,
        },
        disabled: !enabled,
        onPress: toggle.handler,
      },
      children,
    );
  };
  ListItem.LeadingContent = Slot;
  ListItem.HeadlineContent = Slot;
  ListItem.TrailingContent = Slot;
  // A checkbox with no handler is drawing only, hidden from screen readers.
  const Checkbox = ({
    value,
    enabled = true,
    onCheckedChange,
  }: {
    value: boolean;
    enabled?: boolean;
    onCheckedChange?: (next: boolean) => void;
  }) =>
    onCheckedChange
      ? React.createElement(Pressable, {
          accessibilityRole: "checkbox",
          accessibilityState: { checked: value, disabled: !enabled },
          disabled: !enabled,
          onPress: () => onCheckedChange(!value),
        })
      : null;
  const ModalBottomSheet = ({
    onDismissRequest,
    children,
  }: {
    onDismissRequest: () => void;
    children?: unknown;
  }) =>
    React.createElement(
      View,
      null,
      React.createElement(Pressable, {
        accessibilityRole: "button",
        accessibilityLabel: "Dismiss sheet",
        onPress: onDismissRequest,
      }),
      children,
    );
  const OutlinedTextField = ({
    onValueChange,
    children,
  }: {
    onValueChange?: (next: string) => void;
    children?: unknown;
  }) => {
    const placeholder = React.Children.toArray(children)
      .filter((child: { type?: unknown }) => child.type === Placeholder)
      .map(
        (child: { props: { children?: { props?: { children?: string } } } }) =>
          child.props.children?.props?.children,
      )[0];
    return React.createElement(TextInput, {
      accessibilityLabel: placeholder,
      onChangeText: onValueChange,
    });
  };
  const Placeholder = Slot;
  OutlinedTextField.Placeholder = Placeholder;
  return {
    Button: MockButton,
    Checkbox,
    Card: Box,
    Column: Box,
    DropdownMenu,
    DropdownMenuItem,
    FilterChip,
    FlowRow: Box,
    Host: Box,
    // Speaks its description, as an icon button's icon names the button.
    Icon: ({ contentDescription }: { contentDescription?: string }) =>
      contentDescription
        ? React.createElement(View, {
            accessibilityLabel: contentDescription,
          })
        : null,
    IconButton: MockButton,
    LazyColumn: Box,
    LinearProgressIndicator: () => null,
    ListItem,
    LoadingIndicator: () =>
      React.createElement(View, { accessibilityLabel: "Loading" }),
    ModalBottomSheet,
    OutlinedButton: MockButton,
    OutlinedTextField,
    RNHostView: Box,
    Row: Box,
    Spacer: () => null,
    Text: MockText,
    TextButton: MockButton,
  };
});
jest.mock("@expo/ui/jetpack-compose/modifiers", () => ({
  clickable: () => ({}),
  size: () => ({}),
  fillMaxWidth: () => ({}),
  padding: () => ({}),
  weight: () => ({}),
  semantics: (config: object) => ({ $type: "semantics", ...config }),
  selectable: (selected: boolean, handler: () => void) => ({
    $type: "selectable",
    selected,
    handler,
  }),
  toggleable: (value: boolean, handler: () => void, options?: object) => ({
    $type: "toggleable",
    value,
    handler,
    options,
  }),
}));
// The native header's search bar and toolbar draw in the navigation bar,
// which a screen rendered alone in a test has none of. The stand ins draw
// them inline: the search bar as a field named by its placeholder with a
// Clear search button and the `setText` / `clearText` commands, the toolbar
// buttons as pressables named by their label
// (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 10).
jest.mock("expo-router", () => {
  const React = require("react");
  const { Pressable, Text, TextInput, View } = require("react-native");
  const actual = jest.requireActual("expo-router");
  type MockSearchBarProps = {
    ref?: { current: unknown };
    placeholder?: string;
    onChangeText?: (event: { nativeEvent: { text: string } }) => void;
  };
  function SearchBar({ ref, placeholder, onChangeText }: MockSearchBarProps) {
    const [value, setValue] = React.useState("");
    const change = (text: string) => {
      setValue(text);
      onChangeText?.({ nativeEvent: { text } });
    };
    React.useImperativeHandle(ref, () => ({
      setText: (text: string) => setValue(text),
      clearText: () => setValue(""),
      focus: () => {},
      blur: () => {},
      toggleCancelButton: () => {},
      cancelSearch: () => {},
    }));
    return React.createElement(
      View,
      null,
      React.createElement(TextInput, {
        accessibilityLabel: placeholder,
        placeholder,
        value,
        onChangeText: change,
      }),
      value === ""
        ? null
        : React.createElement(
            Pressable,
            {
              accessibilityRole: "button",
              accessibilityLabel: "Clear search",
              onPress: () => change(""),
            },
            React.createElement(Text, null, "Clear search"),
          ),
    );
  }
  function Toolbar({ children }: { children?: unknown }) {
    return React.createElement(View, null, children);
  }
  // A badge joins the spoken name as Android's toolbar reads it ("Filters, 2").
  Toolbar.Button = ({
    accessibilityLabel,
    onPress,
    children,
  }: {
    accessibilityLabel?: string;
    onPress?: () => void;
    children?: unknown;
  }) => {
    const badge = React.Children.toArray(children)
      .filter((child: { type?: unknown }) => child.type === Toolbar.Badge)
      .map(
        (child: { props: { children?: string } }) => child.props.children,
      )[0];
    const name = badge ? `${accessibilityLabel}, ${badge}` : accessibilityLabel;
    return React.createElement(
      Pressable,
      { accessibilityRole: "button", accessibilityLabel: name, onPress },
      React.createElement(Text, null, name),
    );
  };
  // The header's menu: a button that opens its actions, as a tap does.
  Toolbar.Menu = ({
    accessibilityLabel,
    children,
  }: {
    accessibilityLabel?: string;
    children?: unknown;
  }) => {
    const [open, setOpen] = React.useState(false);
    return React.createElement(
      View,
      null,
      React.createElement(Pressable, {
        accessibilityRole: "button",
        accessibilityLabel,
        onPress: () => setOpen(!open),
      }),
      open
        ? React.createElement(View, { accessibilityRole: "menu" }, children)
        : null,
    );
  };
  Toolbar.MenuAction = ({
    disabled,
    onPress,
    children,
  }: {
    disabled?: boolean;
    onPress?: () => void;
    children?: string;
  }) =>
    React.createElement(
      Pressable,
      {
        accessibilityRole: "menuitem",
        accessibilityState: { disabled: Boolean(disabled) },
        disabled,
        onPress,
      },
      React.createElement(Text, null, children),
    );
  Toolbar.Label = ({ children }: { children?: string }) => children ?? null;
  Toolbar.Badge = (_props: { children?: string }) => null;
  Toolbar.Icon = () => null;
  Toolbar.Spacer = () => null;
  const Stack = Object.assign(
    (props: object) => React.createElement(actual.Stack, props),
    actual.Stack,
    { SearchBar, Toolbar },
  );
  return { ...actual, Stack };
});
