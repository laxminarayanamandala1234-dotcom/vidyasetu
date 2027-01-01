"use client";

import { ShareMenu, type ShareSnapshotKind } from "./ShareMenu";

interface WhatsAppShareButtonProps {
  label?: string;
  kind: ShareSnapshotKind;
  title: string;
  payload: Record<string, unknown>;
  buildMessage: (shareUrl?: string) => string;
  compact?: boolean;
}

export function WhatsAppShareButton(props: WhatsAppShareButtonProps) {
  return (
    <ShareMenu
      title={props.title}
      text={props.buildMessage}
      kind={props.kind}
      payload={props.payload}
      label="Share"
      whatsappLabel={props.label || "WhatsApp"}
      compact={props.compact}
    />
  );
}
