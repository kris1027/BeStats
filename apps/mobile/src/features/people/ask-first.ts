import { FOLLOW_COPY, type FollowQuestion } from "@bestats/core/people/follow";
import { Alert } from "react-native";

/**
 * Asks before a follow action the person cannot take back alone, in the
 * platform's own dialog with Cancel and one destructive button (spec 0046,
 * AC-3, AC-10).
 */
export function askFirst(question: FollowQuestion, onConfirm: () => void) {
  Alert.alert(question.title, question.body, [
    { text: FOLLOW_COPY.cancel, style: "cancel" },
    { text: question.confirm, style: "destructive", onPress: onConfirm },
  ]);
}
