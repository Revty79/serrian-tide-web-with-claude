"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import * as scopedActions from "./scoped-actions";
import type { ChatActionError } from "@/features/chat/chat-action";
import {
  CHAT_CONTENT_MAX_LENGTH,
  CHAT_DELETION_REASON_MAX_LENGTH,
  type ChatMessageDto,
  type ChatRoomDirectory,
  type ChatWorkspaceBootstrap,
  type DirectMessageUserSearchResult,
} from "@/features/chat/chat";
import {
  createChatClientRequestId,
  findChatDirectoryRoom,
  getChatRoomMetadata,
  getChatSubmissionIdentity,
  isChatViewportNearNewest,
  isCurrentChatRoomLoad,
  mergeChatMessages,
  prependOlderChatMessages,
  preserveChatRoomSelection,
  reconcileChatRoomArchiveState,
  reconcileDeletedChatMessage,
  reconcileLiveChatMessage,
  reconcilePostedChatMessage,
  retainChatSubmissionIdentityAfterDraftChange,
  terminalChatDestination,
  type ChatRoomLoadToken,
  type ChatSubmissionIdentity,
} from "@/features/chat/chat-interface";
import { ChatLiveConnection } from "@/features/chat/chat-live-connection";

import { TourButton } from "@/features/navigation/directory/entrance";
import { RefreshCw } from "lucide-react";
import { ReportMessage } from "./report-message";
import styles from "./chat.module.css";
import center from "@/platform/ui/commons-center.module.css";
import extras from "@/platform/ui/commons-extras.module.css";
import { editMessageAction } from "@/app/commons/reading-actions";
import { Campfire, CommonsBar, isWide, type CommonsSide } from "@/platform/ui/commons-center";
import { Board, type BoardDrafts } from "@/platform/ui/commons-board";
import { PeoplePanel, type Side } from "@/platform/ui/commons-people";
import { ConversationTools, DayRule, EditMessage, EmojiPicker, JumpToLatest, MessageMenu, MessageText, PresenceDot, presenceLabel, RoomMarks, roomNote, Tip, usePulse } from "@/platform/ui/commons-extras";
import type { FoundMessage, Notice, OpenPost, People, PeopleTab, Pulse, RoomState } from "@/platform/community/pulse";
import { globalChatRoomLabel } from "@/features/chat/chat-routes";

import { chatHomeHref, type ChatHome } from "@/features/chat/chat-home";

type RoomLoadState = "empty" | "loading" | "ready" | "error";
type Answering = { id: number; author: string; text: string };
/** Unsent words belong to a room, or to one post in it. */
const draftKey = (roomSlug: string, postId: number | null) => postId === null ? roomSlug : `${roomSlug}#${postId}`;

function stableTimestampLabel(isoValue: string): string {
  const date = new Date(isoValue);
  return Number.isNaN(date.valueOf())
    ? "Unknown time"
    : `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function subscribeToHydration(): () => void {
  return () => undefined;
}

function LocalChatTime({ isoValue, timeOnly = false }: { isoValue: string; timeOnly?: boolean }) {
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const date = new Date(isoValue);
  const now = new Date();
  const sameDay = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();
  const label = hydrated && !Number.isNaN(date.valueOf())
    ? sameDay || timeOnly
      ? date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : date.toLocaleString([], {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
    : stableTimestampLabel(isoValue);

  return <time dateTime={isoValue}>{label}</time>;
}

function actionErrorMessage(error: ChatActionError): string {
  if (error.code === "RATE_LIMITED" && error.retryAfterMs) {
    const seconds = Math.max(1, Math.ceil(error.retryAfterMs / 1_000));
    return `${error.message} Try again in about ${seconds} second${seconds === 1 ? "" : "s"}.`;
  }
  return error.message;
}

function RoomButton({
  active,
  archived,
  label,
  detail,
  state,
  mark,
  look,
  onSelect,
}: {
  active: boolean;
  archived: boolean;
  label: string;
  detail?: string;
  state?: RoomState;
  mark?: string;
  look: Record<string, string>;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? "page" : undefined}
      className={`${look.roomButton} ${active ? look.roomButtonActive : ""}`}
    >
      <span className={look.roomButtonText}>
        <strong><PresenceDot presence={state?.presence} />{mark ? <span aria-hidden="true">{mark}</span> : null}{label}</strong>
        {detail ? <small>{detail}</small> : null}
      </span>
      {active || archived || state?.unread || state?.muted ? (
        <span className={look.roomBadges}>
          <RoomMarks state={state} />
          {active && !mark ? <span className={styles.currentBadge}>Current</span> : null}
          {archived ? <span className={styles.archivedBadge}>Archived</span> : null}
        </span>
      ) : null}
    </button>
  );
}

function EmptyRoomGroup({ children }: { children: React.ReactNode }) {
  return <p className={styles.roomGroupEmpty}>{children}</p>;
}

export function ChatWorkspace({ initialBootstrap, initialPulse, home, commons }: { initialBootstrap: ChatWorkspaceBootstrap; initialPulse: Pulse; home: ChatHome; commons?: { people: People; find: string; tab: PeopleTab | null } }) {
  const campaignHome = home.kind === "campaign";
  const heading = campaignHome ? "Campaign Communication" : "The Commons";
  // The Commons has its own arrangement. What its stylesheet doesn't name looks the same in both places.
  const look: Record<string, string> = campaignHome ? styles : { ...styles, ...center };
  /** The open post of the board, which every request for messages is about. */
  const postRef = useRef<number | null>(initialBootstrap.history?.post?.id ?? null);
  const deleteChatMessageAction = scopedActions.deleteChatMessageAction.bind(null, home);
  const getOrCreateDirectConversationAction = scopedActions.getOrCreateDirectConversationAction.bind(null, home);
  const listAccessibleChatRoomsAction = scopedActions.listAccessibleChatRoomsAction.bind(null, home);
  const loadChatHistoryAction = (input: { roomSlug: string }) => scopedActions.loadChatHistoryAction(home, { ...input, post: postRef.current });
  const loadChatMessageAction = scopedActions.loadChatMessageAction.bind(null, home);
  const loadOlderChatMessagesAction = (input: { roomSlug: string; cursor: string }) => scopedActions.loadOlderChatMessagesAction(home, { ...input, post: postRef.current });
  const postChatMessageAction = (input: { roomSlug: string; content: string; clientRequestId: string }) => scopedActions.postChatMessageAction(home, { ...input, post: postRef.current, replyTo: answering?.id ?? null });
  const searchDirectMessageUsersAction = scopedActions.searchDirectMessageUsersAction.bind(null, home);
  const router = useRouter();
  const initialHistory = initialBootstrap.history;
  const [directory, setDirectory] = useState(initialBootstrap.directory);
  const [activeRoomSlug, setActiveRoomSlug] = useState(initialBootstrap.selectedRoomSlug);
  const [messages, setMessages] = useState(initialHistory?.messages ?? []);
  const [hasOlder, setHasOlder] = useState(initialHistory?.hasOlder ?? false);
  const [olderCursor, setOlderCursor] = useState(initialHistory?.olderCursor ?? null);
  const [roomLoadState, setRoomLoadState] = useState<RoomLoadState>(
    initialBootstrap.selectedRoomSlug ? "ready" : "empty",
  );
  const [roomError, setRoomError] = useState<string | null>(null);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [moderationReason, setModerationReason] = useState("");
  const [deletingMessageId, setDeletingMessageId] = useState<number | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [directPanelOpen, setDirectPanelOpen] = useState(false);
  const [directSearch, setDirectSearch] = useState("");
  const [directResults, setDirectResults] = useState<DirectMessageUserSearchResult[] | null>(null);
  const [directSearching, setDirectSearching] = useState(false);
  const [directOpeningUserId, setDirectOpeningUserId] = useState<string | null>(null);
  const [directError, setDirectError] = useState<string | null>(null);
  const [terminalDestination, setTerminalDestination] = useState<"/login" | "/access" | null>(null);
  const [post, setPost] = useState<OpenPost | null>(initialHistory?.post ?? null);
  const [answering, setAnswering] = useState<Answering | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [reportingId, setReportingId] = useState<number | null>(null);
  const [boardSignal, setBoardSignal] = useState(0);
  const [boardDrafts] = useState<BoardDrafts>(() => new Map());
  const [panel, setPanel] = useState<CommonsSide>(commons?.tab ? "people" : "chat");
  const [sides, setSides] = useState({ rooms: true, people: true });
  const [side, setSide] = useState<Side>({ tab: commons?.tab ?? "Members", person: null });

  const activeRoomSlugRef = useRef(activeRoomSlug);
  const loadSequenceRef = useRef(0);
  const activeLoadTokenRef = useRef<ChatRoomLoadToken>({
    roomSlug: activeRoomSlug ?? "",
    sequence: 0,
  });
  const historyViewportRef = useRef<HTMLDivElement>(null);
  const conversationHeadingRef = useRef<HTMLHeadingElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const directSearchRef = useRef<HTMLInputElement>(null);
  const directTriggerRef = useRef<HTMLButtonElement | null>(null);
  const sendingRef = useRef(false);
  const draftRef = useRef("");
  const submissionIdentityRef = useRef<ChatSubmissionIdentity | null>(null);
  const followNewestRef = useRef(!initialHistory?.post);
  const draftsRef = useRef(new Map<string, { text: string; answering: Answering | null }>());
  const [atNewest, setAtNewest] = useState(!initialHistory?.post);
  const { pulse, change: changeConversation, refresh: refreshPulse } = usePulse(home, initialPulse, { roomSlug: activeRoomSlug, post: post?.id ?? null, newestId: roomLoadState === "ready" ? messages.at(-1)?.id ?? 0 : 0, atNewest });

  const activeRoom = useMemo(
    () => findChatDirectoryRoom(directory, activeRoomSlug),
    [directory, activeRoomSlug],
  );
  const roomMetadata = activeRoom ? getChatRoomMetadata(activeRoom) : null;

  useLayoutEffect(() => {
    if (!followNewestRef.current) return;
    const viewport = historyViewportRef.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [activeRoomSlug, messages, roomLoadState]);

  // A post opens at its beginning. What fits on screen decides whether it counts as read.
  useEffect(() => {
    if (!post || roomLoadState !== "ready") return;
    const frame = requestAnimationFrame(() => {
      const viewport = historyViewportRef.current;
      if (viewport) setAtNewest(isChatViewportNearNewest(viewport));
    });
    return () => cancelAnimationFrame(frame);
  }, [post, roomLoadState, messages]);

  function updateHistoryFollowState() {
    const viewport = historyViewportRef.current;
    if (viewport) followNewestRef.current = isChatViewportNearNewest(viewport);
    setAtNewest(followNewestRef.current);
  }

  function jumpToLatest() {
    const viewport = historyViewportRef.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
    updateHistoryFollowState();
  }

  /** Unsent words stay with the conversation they were written in. */
  function changeDraftRoom(roomSlug: string, nextPost: OpenPost | null = null) {
    const previous = activeRoomSlugRef.current && draftKey(activeRoomSlugRef.current, postRef.current);
    const next = draftKey(roomSlug, nextPost?.id ?? null);
    postRef.current = nextPost?.id ?? null;
    setPost(nextPost);
    setPanel("chat");
    setEditingId(null);
    setReportingId(null);
    if (previous === next) return;
    if (previous) draftsRef.current.set(previous, { text: draftRef.current, answering });
    const kept = draftsRef.current.get(next);
    draftRef.current = kept?.text ?? "";
    submissionIdentityRef.current = null;
    setDraft(draftRef.current);
    setAnswering(kept?.answering ?? null);
  }

  const stillOpen = (roomSlug: string, postId: number | null) => activeRoomSlugRef.current === roomSlug && postRef.current === postId;

  /** Loads older messages until the one that was searched for is on screen. */
  async function showMessage(messageId: number, from = olderCursor): Promise<string | null> {
    const roomSlug = activeRoomSlugRef.current, openPostId = postRef.current;
    const element = () => historyViewportRef.current?.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
    let cursor = from;
    for (let page = 0; roomSlug && !element() && cursor && page < 20; page += 1) {
      const result = await loadOlderChatMessagesAction({ roomSlug, cursor });
      if (!result.ok && handleTerminalAuthorizationError(result.error)) return null;
      if (!roomSlug || !stillOpen(roomSlug, openPostId)) return null;
      if (!result.ok) return actionErrorMessage(result.error);
      followNewestRef.current = false;
      setMessages((current) => prependOlderChatMessages(current, result.data));
      setHasOlder(result.data.hasOlder);
      setOlderCursor(result.data.olderCursor);
      cursor = result.data.olderCursor;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    const message = element();
    if (!message) return "That message is further back. Load older messages to reach it.";
    followNewestRef.current = false;
    message.scrollIntoView({ block: "center" });
    message.animate?.([{ outline: "2px solid var(--st-secondary)" }, { outline: "2px solid transparent" }], { duration: 2_400 });
    return null;
  }

  /** Opens the conversation a message is in, then the message. A search on the board can lead to any of its posts. */
  async function showMessageIn(roomSlug: string, found: { id: number; post: number | null; title?: string | null }): Promise<string | null> {
    if (stillOpen(roomSlug, found.post)) return showMessage(found.id);
    const cursor = await openRoom(roomSlug, false, found.post === null ? null : { id: found.post, title: found.title ?? "", open: true });
    if (cursor === undefined) return "That conversation can’t be opened.";
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return showMessage(found.id, cursor);
  }

  async function visitNotice(notice: Notice) {
    if (!notice.room || !notice.messageId) return;
    if (notice.room.campaignId) router.push(chatHomeHref({ kind: "campaign", campaignId: notice.room.campaignId }, notice.room.slug));
    else setWorkspaceNotice(await showMessageIn(notice.room.slug, { id: notice.messageId, post: notice.post }));
  }

  function showPerson(person: string) {
    setSide((current) => ({ ...current, person }));
    setPanel("people");
    setSides((current) => ({ ...current, people: true }));
  }

  /** Wide screens show the panels together, so the buttons open and close them. Narrow ones switch between them. */
  function choosePanel(next: CommonsSide) {
    if (isWide()) setSides((current) => next === "chat" ? { rooms: false, people: false } : { ...current, [next]: !current[next] });
    else setSides({ rooms: true, people: true });
    setPanel(next);
  }
  function leaveHiddenConversation() {
    const next = directory.globalRooms[0] ?? directory.directConversations.find((room) => room.slug !== activeRoomSlugRef.current);
    if (next) void openRoom(next.slug);
  }

  function clearChatStateForTerminalAuthorization(destination: "/login" | "/access") {
    const sequence = ++loadSequenceRef.current;
    activeRoomSlugRef.current = null;
    activeLoadTokenRef.current = { roomSlug: "", sequence };
    sendingRef.current = false;
    draftRef.current = "";
    draftsRef.current.clear();
    submissionIdentityRef.current = null;
    setDirectory({ globalRooms: [], campaignRooms: [], directConversations: [] });
    setActiveRoomSlug(null);
    setMessages([]);
    setHasOlder(false);
    setOlderCursor(null);
    setRoomLoadState("empty");
    setRoomError(null);
    setWorkspaceNotice(null);
    postRef.current = null;
    setPost(null);
    setAnswering(null);
    boardDrafts.clear();
    setRefreshing(false);
    setLoadingOlder(false);
    setDraft("");
    setSubmitting(false);
    setComposerError(null);
    setConfirmDeleteId(null);
    setModerationReason("");
    setDeletingMessageId(null);
    setMessageError(null);
    setDirectPanelOpen(false);
    setDirectSearch("");
    setDirectResults(null);
    setDirectSearching(false);
    setDirectOpeningUserId(null);
    setDirectError(null);
    setTerminalDestination(destination);
    router.replace(destination);
    router.refresh();
  }

  function handleTerminalAuthorizationError(error: ChatActionError): boolean {
    const destination = terminalChatDestination(error.code);
    if (!destination) return false;
    clearChatStateForTerminalAuthorization(destination);
    return true;
  }

  function updateRoomUrl(roomSlug: string) {
    router.replace(chatHomeHref(home, roomSlug) + (postRef.current ? `&post=${postRef.current}` : ""), { scroll: false });
  }

  /** Returns where older messages continue, or nothing when the conversation didn't open. */
  async function openRoom(roomSlug: string, focusComposer = false, nextPost: OpenPost | null = null): Promise<string | null | undefined> {
    const authorizedRoom = findChatDirectoryRoom(directory, roomSlug);
    if (!authorizedRoom) return;
    changeDraftRoom(roomSlug, nextPost);
    setAtNewest(!nextPost);
    const token = { roomSlug, sequence: ++loadSequenceRef.current };
    activeLoadTokenRef.current = token;
    activeRoomSlugRef.current = roomSlug;
    followNewestRef.current = !nextPost;
    setActiveRoomSlug(roomSlug);
    setMessages([]);
    setHasOlder(false);
    setOlderCursor(null);
    setRoomError(null);
    setWorkspaceNotice(null);
    setRefreshing(false);
    setLoadingOlder(false);
    setDeletingMessageId(null);
    setMessageError(null);
    setComposerError(null);
    setConfirmDeleteId(null);
    setModerationReason("");
    setRoomLoadState("loading");
    updateRoomUrl(roomSlug);

    const result = await loadChatHistoryAction({ roomSlug });
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (!isCurrentChatRoomLoad(activeRoomSlugRef.current, activeLoadTokenRef.current, token)) return;
    if (!result.ok) {
      setRoomLoadState("error");
      setRoomError(actionErrorMessage(result.error));
      if (result.error.code === "ROOM_UNAVAILABLE") void refreshDirectoryAfterRoomChange(roomSlug);
      return;
    }
    setMessages(result.data.messages);
    setPost(result.data.post ?? null);
    setDirectory((current) => reconcileChatRoomArchiveState(
      current,
      roomSlug,
      result.data.room.archived,
    ));
    setHasOlder(result.data.hasOlder);
    setOlderCursor(result.data.olderCursor);
    setRoomLoadState("ready");
    requestAnimationFrame(() => {
      if (focusComposer && !result.data.room.archived) composerRef.current?.focus({ preventScroll: true });
      else conversationHeadingRef.current?.focus({ preventScroll: true });
    });
    return result.data.olderCursor;
  }

  async function refreshDirectoryAfterRoomChange(previousRoomSlug: string) {
    const result = await listAccessibleChatRoomsAction();
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (!result.ok || activeRoomSlugRef.current !== previousRoomSlug) return;
    setDirectory(result.data);
    void refreshPulse();
    const nextRoomSlug = preserveChatRoomSelection(result.data, previousRoomSlug);
    if (nextRoomSlug && nextRoomSlug !== previousRoomSlug) {
      await openAuthorizedRoomFromDirectory(nextRoomSlug, result.data);
      setWorkspaceNotice("That conversation is no longer available. Another authorized room has been selected.");
    } else if (!nextRoomSlug) {
      activeRoomSlugRef.current = null;
      setActiveRoomSlug(null);
      setMessages([]);
      setRoomLoadState("empty");
      setWorkspaceNotice("That conversation is no longer available, and no other Chat room is currently accessible.");
      router.replace(chatHomeHref(home), { scroll: false });
    }
  }

  async function reconcileNewestHistoryFromLive(roomSlug: string) {
    if (activeRoomSlugRef.current !== roomSlug) return;
    const openPostId = postRef.current;
    const result = await loadChatHistoryAction({ roomSlug });
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (!stillOpen(roomSlug, openPostId)) return;
    if (!result.ok) {
      if (result.error.code === "ROOM_UNAVAILABLE") {
        await refreshDirectoryAfterRoomChange(roomSlug);
      }
      return;
    }
    setMessages((current) => mergeChatMessages(current, result.data.messages));
    setDirectory((current) => reconcileChatRoomArchiveState(
      current,
      roomSlug,
      result.data.room.archived,
    ));
  }

  async function reconcileExactMessageFromLive(roomSlug: string, messageId: number) {
    if (activeRoomSlugRef.current !== roomSlug) return;
    const result = await loadChatMessageAction({ roomSlug, messageId });
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (activeRoomSlugRef.current !== roomSlug) return;
    if (!result.ok) {
      if (result.error.code === "ROOM_UNAVAILABLE") {
        await refreshDirectoryAfterRoomChange(roomSlug);
      }
      return;
    }
    if (result.data.room.slug !== roomSlug) return;
    const itsPost = result.data.extra?.post ?? null;
    if (itsPost !== null) setBoardSignal((current) => current + 1);
    if (postRef.current !== null && itsPost !== postRef.current) return;
    if (itsPost !== null && itsPost === result.data.id) setPost((current) => current && { ...current, title: result.data.extra?.title ?? "Removed post", open: !result.data.deleted });
    if (result.data.id === confirmDeleteId && (result.data.deleted || !result.data.canDelete)) {
      setConfirmDeleteId(null);
      setModerationReason("");
    }
    setMessages((current) => reconcileLiveChatMessage(current, result.data));
  }

  async function openAuthorizedRoomFromDirectory(
    roomSlug: string,
    currentDirectory: ChatRoomDirectory,
    focusComposer = false,
  ) {
    const authorizedRoom = findChatDirectoryRoom(currentDirectory, roomSlug);
    if (!authorizedRoom) return;
    changeDraftRoom(roomSlug);
    setAtNewest(true);
    setDirectory(currentDirectory);
    const token = { roomSlug, sequence: ++loadSequenceRef.current };
    activeLoadTokenRef.current = token;
    activeRoomSlugRef.current = roomSlug;
    followNewestRef.current = true;
    setActiveRoomSlug(roomSlug);
    setMessages([]);
    setHasOlder(false);
    setOlderCursor(null);
    setRoomError(null);
    setRefreshing(false);
    setLoadingOlder(false);
    setDeletingMessageId(null);
    setMessageError(null);
    setComposerError(null);
    setConfirmDeleteId(null);
    setModerationReason("");
    setRoomLoadState("loading");
    updateRoomUrl(roomSlug);
    const result = await loadChatHistoryAction({ roomSlug });
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (!isCurrentChatRoomLoad(activeRoomSlugRef.current, activeLoadTokenRef.current, token)) return;
    if (!result.ok) {
      setRoomLoadState("error");
      setRoomError(actionErrorMessage(result.error));
      return;
    }
    setMessages(result.data.messages);
    setDirectory((current) => reconcileChatRoomArchiveState(
      current,
      roomSlug,
      result.data.room.archived,
    ));
    setHasOlder(result.data.hasOlder);
    setOlderCursor(result.data.olderCursor);
    setRoomLoadState("ready");
    requestAnimationFrame(() => {
      if (focusComposer && !result.data.room.archived) composerRef.current?.focus({ preventScroll: true });
      else conversationHeadingRef.current?.focus({ preventScroll: true });
    });
  }

  async function refreshMessages() {
    const roomSlug = activeRoomSlugRef.current;
    if (!roomSlug || refreshing) return;
    const token = { roomSlug, sequence: ++loadSequenceRef.current };
    activeLoadTokenRef.current = token;
    setRefreshing(true);
    setRoomError(null);
    const result = await loadChatHistoryAction({ roomSlug });
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (!isCurrentChatRoomLoad(activeRoomSlugRef.current, activeLoadTokenRef.current, token)) return;
    setRefreshing(false);
    if (!result.ok) {
      setRoomError(actionErrorMessage(result.error));
      if (result.error.code === "ROOM_UNAVAILABLE") void refreshDirectoryAfterRoomChange(roomSlug);
      return;
    }
    setMessages((current) => mergeChatMessages(current, result.data.messages));
    setDirectory((current) => reconcileChatRoomArchiveState(
      current,
      roomSlug,
      result.data.room.archived,
    ));
    if (messages.length === 0) {
      setHasOlder(result.data.hasOlder);
      setOlderCursor(result.data.olderCursor);
    }
  }

  async function loadOlderMessages() {
    const roomSlug = activeRoomSlugRef.current, openPostId = postRef.current;
    if (!roomSlug || !olderCursor || loadingOlder) return;
    const viewport = historyViewportRef.current;
    const anchor = messages[0];
    const anchorElement = anchor
      ? viewport?.querySelector<HTMLElement>(`[data-message-id="${anchor.id}"]`)
      : null;
    const anchorViewportOffset = anchorElement && viewport
      ? anchorElement.getBoundingClientRect().top - viewport.getBoundingClientRect().top
      : null;
    setLoadingOlder(true);
    setRoomError(null);
    const result = await loadOlderChatMessagesAction({ roomSlug, cursor: olderCursor });
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (!stillOpen(roomSlug, openPostId)) return;
    setLoadingOlder(false);
    if (!result.ok) {
      setRoomError(actionErrorMessage(result.error));
      return;
    }
    followNewestRef.current = false;
    setMessages((current) => prependOlderChatMessages(current, result.data));
    setDirectory((current) => reconcileChatRoomArchiveState(
      current,
      roomSlug,
      result.data.room.archived,
    ));
    setHasOlder(result.data.hasOlder);
    setOlderCursor(result.data.olderCursor);
    requestAnimationFrame(() => {
      if (!viewport || !anchor || anchorViewportOffset === null) return;
      const repositioned = viewport.querySelector<HTMLElement>(`[data-message-id="${anchor.id}"]`);
      if (repositioned) {
        viewport.scrollTop += repositioned.getBoundingClientRect().top
          - viewport.getBoundingClientRect().top
          - anchorViewportOffset;
      }
      followNewestRef.current = isChatViewportNearNewest(viewport);
    });
  }

  function changeDraft(event: ChangeEvent<HTMLTextAreaElement>) {
    writeDraft(event.target.value);
  }

  function addEmoji(emoji: string) {
    const field = composerRef.current;
    const at = field?.selectionStart ?? draftRef.current.length;
    const content = draftRef.current.slice(0, at) + emoji + draftRef.current.slice(field?.selectionEnd ?? at);
    if (content.length > CHAT_CONTENT_MAX_LENGTH) return;
    writeDraft(content);
    requestAnimationFrame(() => { field?.focus({ preventScroll: true }); field?.setSelectionRange(at + emoji.length, at + emoji.length); });
  }

  function writeDraft(content: string) {
    draftRef.current = content;
    submissionIdentityRef.current = retainChatSubmissionIdentityAfterDraftChange(
      submissionIdentityRef.current,
      content,
    );
    setDraft(content);
    setComposerError(null);
  }

  async function sendMessage() {
    if (sendingRef.current) return;
    const roomSlug = activeRoomSlugRef.current, openPostId = postRef.current;
    const content = draftRef.current;
    if (!roomSlug || !activeRoom || activeRoom.archived) return;
    if (!/\S/u.test(content)) {
      setComposerError("Enter a message before sending.");
      return;
    }
    if (content.length > CHAT_CONTENT_MAX_LENGTH) {
      setComposerError(`Messages cannot exceed ${CHAT_CONTENT_MAX_LENGTH} characters.`);
      return;
    }
    sendingRef.current = true;
    setSubmitting(true);
    setComposerError(null);
    try {
      const identity = getChatSubmissionIdentity(
        submissionIdentityRef.current,
        content,
        () => createChatClientRequestId(window.crypto.getRandomValues(new Uint8Array(16))),
      );
      submissionIdentityRef.current = identity;
      const result = await postChatMessageAction({
        roomSlug,
        content,
        clientRequestId: identity.clientRequestId,
      });
      if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
      if (!stillOpen(roomSlug, openPostId)) {
        // It was sent while another conversation was opening, so it is no longer unsent.
        const key = draftKey(roomSlug, openPostId);
        if (result.ok && draftsRef.current.get(key)?.text === content) draftsRef.current.delete(key);
        return;
      }
      if (!result.ok) {
        setComposerError(actionErrorMessage(result.error));
        if (result.error.code === "ROOM_UNAVAILABLE" || result.error.code === "ROOM_ARCHIVED") {
          void refreshDirectoryAfterRoomChange(roomSlug);
        }
        return;
      }
      followNewestRef.current = true;
      setMessages((current) => reconcilePostedChatMessage(current, result.data.message));
      submissionIdentityRef.current = null;
      draftRef.current = "";
      setDraft("");
      setAnswering(null);
      requestAnimationFrame(() => composerRef.current?.focus({ preventScroll: true }));
    } catch {
      if (activeRoomSlugRef.current === roomSlug) {
        setComposerError("The message could not be sent. Check your connection and try again.");
      }
    } finally {
      sendingRef.current = false;
      setSubmitting(false);
    }
  }

  function submitComposer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  function composerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void sendMessage();
    }
  }

  async function saveEdit(message: ChatMessageDto, content: string, title: string | undefined): Promise<string | null> {
    const roomSlug = activeRoomSlugRef.current;
    if (!roomSlug) return null;
    const result = await editMessageAction(home, { roomSlug, messageId: message.id, content, title }).catch(() => null);
    if (!result) return "The change could not be saved. Check your connection and try again.";
    if (!result.ok) return handleTerminalAuthorizationError(result.error) ? null : actionErrorMessage(result.error);
    setMessages((current) => reconcileDeletedChatMessage(current, result.data));
    if (result.data.extra?.title) setPost((current) => current && current.id === message.id ? { ...current, title: result.data.extra!.title! } : current);
    setEditingId(null);
    return null;
  }

  function beginDeleteConfirmation(messageId: number) {
    setEditingId(null);
    setReportingId(null);
    setConfirmDeleteId(messageId);
    setModerationReason("");
    setMessageError(null);
  }

  function cancelDeleteConfirmation() {
    setConfirmDeleteId(null);
    setModerationReason("");
  }

  async function deleteMessage(message: ChatMessageDto) {
    const roomSlug = activeRoomSlugRef.current;
    if (!roomSlug || deletingMessageId !== null) return;
    setDeletingMessageId(message.id);
    setMessageError(null);
    const result = await deleteChatMessageAction({
      roomSlug,
      messageId: message.id,
      reason: message.isOwn ? undefined : moderationReason,
    });
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (activeRoomSlugRef.current !== roomSlug) return;
    setDeletingMessageId(null);
    if (!result.ok) {
      setMessageError(actionErrorMessage(result.error));
      return;
    }
    setMessages((current) => reconcileDeletedChatMessage(current, result.data));
    if (message.id === postRef.current) setPost({ id: message.id, title: "Removed post", open: false });
    setConfirmDeleteId(null);
    setModerationReason("");
  }

  async function finishReport(notice: string, blocked: boolean) {
    setReportingId(null);
    if (blocked) await reloadAfterBlock();
    setWorkspaceNotice(notice);
  }

  /** A new block hides messages that are already on screen, so load the room again. */
  async function reloadAfterBlock() {
    const roomSlug = activeRoomSlugRef.current, openPanel = panel;
    if (roomSlug) await openRoom(roomSlug, false, post);
    setPanel(openPanel);
  }

  function openDirectPanel(event: MouseEvent<HTMLButtonElement>) {
    directTriggerRef.current = event.currentTarget;
    setDirectPanelOpen(true);
    setDirectError(null);
    requestAnimationFrame(() => directSearchRef.current?.focus({ preventScroll: true }));
  }

  function closeDirectPanel() {
    if (directSearching || directOpeningUserId) return;
    setDirectPanelOpen(false);
    setDirectError(null);
    requestAnimationFrame(() => directTriggerRef.current?.focus({ preventScroll: true }));
  }

  async function searchDirectUsers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const search = directSearch.trim();
    if (search.length < 2) {
      setDirectResults(null);
      setDirectError("Enter at least two characters to search.");
      return;
    }
    setDirectSearching(true);
    setDirectError(null);
    const result = await searchDirectMessageUsersAction({ search });
    setDirectSearching(false);
    if (!result.ok && handleTerminalAuthorizationError(result.error)) return;
    if (!result.ok) {
      setDirectResults(null);
      setDirectError(actionErrorMessage(result.error));
      return;
    }
    setDirectResults(result.data);
  }

  /** Returns why it didn't open. The dialog shows the same words. */
  async function openDirectConversation(resultUser: DirectMessageUserSearchResult): Promise<string | null> {
    if (directOpeningUserId) return null;
    setDirectOpeningUserId(resultUser.userId);
    setDirectError(null);
    const conversation = await getOrCreateDirectConversationAction({ targetUserId: resultUser.userId });
    if (!conversation.ok && handleTerminalAuthorizationError(conversation.error)) return null;
    if (!conversation.ok) {
      setDirectOpeningUserId(null);
      setDirectError(actionErrorMessage(conversation.error));
      return actionErrorMessage(conversation.error);
    }
    const refreshed = await listAccessibleChatRoomsAction();
    setDirectOpeningUserId(null);
    if (!refreshed.ok && handleTerminalAuthorizationError(refreshed.error)) return null;
    if (!refreshed.ok) {
      setDirectError(actionErrorMessage(refreshed.error));
      return actionErrorMessage(refreshed.error);
    }
    const selected = findChatDirectoryRoom(refreshed.data, conversation.data.slug);
    if (!selected) {
      setDirectError("The conversation could not be opened. Please try again.");
      return "The conversation could not be opened. Please try again.";
    }
    setDirectPanelOpen(false);
    setDirectResults(null);
    setDirectSearch("");
    setWorkspaceNotice(null);
    if (pulse.rooms[conversation.data.slug]?.hidden) void changeConversation(conversation.data.slug, { hidden: false });
    await openAuthorizedRoomFromDirectory(conversation.data.slug, refreshed.data, true);
    return null;
  }

  if (terminalDestination) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <section className={styles.authorizationLoss} role="alert" aria-live="assertive">
            <p className={styles.eyebrow}>{heading} access changed</p>
            <h1>{terminalDestination === "/login" ? "Sign-in required" : "Access no longer available"}</h1>
            <p>
              {terminalDestination === "/login"
                ? "Your session is no longer active. Redirecting to sign in."
                : "Your current permissions no longer permit this conversation. Redirecting to the access page."}
            </p>
          </section>
        </div>
      </main>
    );
  }

  const activeState = activeRoom ? pulse.rooms[activeRoom.slug] : undefined;
  const directRooms = directory.directConversations.filter((room) => room.slug === activeRoomSlug || !pulse.rooms[room.slug]?.hidden);
  const placeOf = (room: { slug: string; archived: boolean }) => (room.archived ? 1_000_000 : 0) + (pulse.rooms[room.slug]?.position ?? 1_000);
  const sharedRooms = [...directory.globalRooms].sort((left, right) => placeOf(left) - placeOf(right));
  const chatRooms = sharedRooms.filter((room) => !pulse.rooms[room.slug]?.board);
  const boardTopics = sharedRooms.filter((room) => pulse.rooms[room.slug]?.board);
  const onBoard = Boolean(activeState?.board);
  const showsPosts = onBoard && !post;
  const mayWrite = Boolean(activeRoom && !activeRoom.archived && !activeState?.staffOnly && (!post || post.open));
  const unreadElsewhere = Object.entries(pulse.rooms).filter(([slug]) => slug !== activeRoomSlug && findChatDirectoryRoom(directory, slug)).reduce((total, [, state]) => total + state.unread, 0);
  const about = !activeRoom || !roomMetadata ? "" : campaignHome ? roomMetadata.contextLabel
    : activeRoom.scope === "direct" ? "Private conversation. Only the two of you can open it."
      : post ? null : activeState?.about || "Open to every member.";

  const live = activeRoom ? (
    <ChatLiveConnection
      key={activeRoom.slug}
      roomSlug={activeRoom.slug}
      home={home}
      onReady={reconcileNewestHistoryFromLive}
      onMessage={reconcileExactMessageFromLive}
      onDirectory={refreshDirectoryAfterRoomChange}
      className={look.liveStatus}
    />
  ) : null;

  const sharedButton = (room: ChatRoomDirectory["globalRooms"][number]) => (
    <RoomButton
      key={room.slug}
      active={activeRoomSlug === room.slug}
      archived={room.archived}
      label={globalChatRoomLabel(room)}
      state={pulse.rooms[room.slug]}
      mark="# "
      look={look}
      onSelect={() => void openRoom(room.slug)}
    />
  );
  const roomGroups = campaignHome ? (
    <section className={styles.roomGroup} aria-labelledby="chat-campaign-rooms">
      <h2 id="chat-campaign-rooms">Campaign Channels</h2>
      {directory.campaignRooms.length ? directory.campaignRooms.map((room) => (
        <RoomButton
          key={room.slug}
          active={activeRoomSlug === room.slug}
          archived={room.archived}
          label={room.campaignName}
          detail={room.name}
          state={pulse.rooms[room.slug]}
          look={look}
          onSelect={() => void openRoom(room.slug)}
        />
      )) : <EmptyRoomGroup>No Campaign Chats are available.</EmptyRoomGroup>}
    </section>
  ) : (
    <>
      <section className={look.roomGroup} aria-labelledby="chat-global-rooms">
        <div className={look.roomGroupHeading}>
          <h2 id="chat-global-rooms">Chat</h2>
          <Tip label="About chat">Global Chat is always here, for everyone. Chat with your table stays in its own Campaign. A number shows new messages.</Tip>
        </div>
        {chatRooms.map(sharedButton)}
      </section>
      {boardTopics.length ? (
        <section className={look.roomGroup} aria-labelledby="commons-board">
          <div className={look.roomGroupHeading}>
            <h2 id="commons-board">Board</h2>
            <Tip label="About the board">Choose a topic to read its posts, reply to one or write your own. Posts stay, so nothing gets lost in the chat.</Tip>
          </div>
          {boardTopics.map(sharedButton)}
        </section>
      ) : null}
      <section className={look.roomGroup} aria-labelledby="chat-direct-rooms">
        <div className={look.roomGroupHeading}>
          <h2 id="chat-direct-rooms">Direct Messages</h2>
          <Tip label="About direct messages">Only the two of you can read these. Hidden conversations come back with the next message.</Tip>
        </div>
        {directRooms.map((room) => (
          <RoomButton
            key={room.slug}
            active={activeRoomSlug === room.slug}
            archived={room.archived}
            label={room.partnerName}
            detail={presenceLabel(pulse.rooms[room.slug]) ?? undefined}
            state={pulse.rooms[room.slug]}
            mark="@"
            look={look}
            onSelect={() => void openRoom(room.slug)}
          />
        ))}
        <button type="button" className={look.newMessage} onClick={openDirectPanel}>+ New Message</button>
      </section>
    </>
  );

  return (
    <main className={look.page} data-chat-workspace data-chat-home={home.kind}>
      <div className={look.shell}>
        {campaignHome ? (
          <header className={styles.hero}>
            <div className={styles.heroCopy}>
              <div className={styles.roomTitle}>
                <h1>{heading}</h1>
                <TourButton steps={[
                  { target: "chat-room-select", title: "Conversations", content: "Switch rooms here. Check the conversation name before sending." },
                  { target: "chat-campaign-rooms", title: "Your Campaign", content: "The channels of this Campaign are listed here. Only its Players and G.O.D. can read them." },
                  { target: "active-room-title", title: "Your conversation", content: "Check this name to see which conversation is open." },
                  { target: "chat-message", title: "Write a message", content: "Write here and select Send to post to the open conversation." },
                  { target: "start-tour", title: "Conversation help", content: "You can replay this tour whenever you need it." },
                ]} />
              </div>
              <p>Talk with your Campaign. An active gameplay Session is not required.</p>
            </div>
            <div className={styles.accountBlock}>
              <Link href="/convergence/communication">Choose another Campaign</Link><Link href="/commons">The Commons</Link>
            </div>
          </header>
        ) : (
          <CommonsBar name={initialBootstrap.displayName} live={live} unread={unreadElsewhere} notices={pulse.notices} board={onBoard} panel={panel} sides={sides} onPanel={choosePanel}>
            <TourButton steps={[
              { target: "commons-title", title: "The Commons", content: "This is where everyone meets. Your conversation is in the middle, with rooms and people beside it. On a phone, the three buttons switch between them." },
              { target: "chat-global-rooms", title: "Global Chat", content: "Global Chat is always here for everyone. Chat with your table stays in its own Campaign." },
              { target: "commons-board", title: "The board", content: "Choose a topic to read posts and reply, or select New Post to write one. Look for a group, ask for help or share an idea." },
              { target: "chat-direct-rooms", title: "Direct messages", content: "Private conversations are listed here. Select New Message to start one." },
              { target: "chat-message", title: "Write a message", content: "Write here and select Send. Use @ and a username to call someone. The ••• beside a message lets you reply, edit your own words or report." },
              { target: "people-toggle", title: "People", content: "Find members, answer friend requests, read your notices and choose who can reach you." },
              { target: "start-tour", title: "Come back any time", content: "You can replay this tour whenever you need it." },
            ]} />
          </CommonsBar>
        )}

        {campaignHome ? (
          <div className={styles.mobileRoomPicker}>
            <label htmlFor="chat-room-select">Conversation</label>
            <div className={styles.mobileRoomControls}>
              <select
                id="chat-room-select"
                value={activeRoomSlug ?? ""}
                onChange={(event) => event.target.value && void openRoom(event.target.value)}
              >
                {!activeRoomSlug ? <option value="">No room available</option> : null}
                {directory.campaignRooms.map((room) => <option key={room.slug} value={room.slug}>{room.campaignName} · {room.name}{room.archived ? " (Archived)" : ""}{roomNote(pulse.rooms[room.slug])}</option>)}
              </select>
            </div>
          </div>
        ) : null}

        {workspaceNotice ? <p className={styles.workspaceNotice} role="status">{workspaceNotice}</p> : null}

        <div className={look.workspace} data-panel={panel} data-rooms={sides.rooms} data-people={sides.people}>
          <aside className={look.sidebar} aria-label="Chat rooms">
            {!campaignHome ? <Campfire /> : null}
            {roomGroups}
          </aside>

          <section className={look.conversation} aria-label="Selected conversation">
            {activeRoom && roomMetadata ? (
              <>
                <header className={look.conversationHeader}>
                  <div>
                    {campaignHome || activeRoom.archived ? (
                      <div className={styles.scopeLine}>
                        {campaignHome ? <span>{roomMetadata.scopeLabel}</span> : null}
                        {activeRoom.archived ? <span className={styles.archivedBadge}>Archived · Read only</span> : null}
                      </div>
                    ) : null}
                    {post ? <button type="button" className={look.backToPosts} onClick={() => void openRoom(activeRoom.slug)}>← {roomMetadata.title}</button> : null}
                    <h2 id="active-room-title" ref={conversationHeadingRef} tabIndex={-1}>{post ? post.title || "Post" : roomMetadata.title}</h2>
                    {about ? <p>{about}</p> : null}
                  </div>
                  <div className={look.conversationControls}>
                    {campaignHome ? live : null}
                    {activeState?.partner && !campaignHome ? <button type="button" onClick={() => showPerson(activeState.partner!)}>Profile</button> : null}
                    <button type="button" aria-label="Refresh Messages" title="Refresh Messages" onClick={() => { setBoardSignal((current) => current + 1); void refreshMessages(); }} disabled={refreshing || roomLoadState === "loading"}>
                      <RefreshCw size={15} aria-hidden="true" />
                    </button>
                  </div>
                </header>

                <ConversationTools
                  key={`tools-${draftKey(activeRoom.slug, post?.id ?? null)}`}
                  home={home}
                  roomSlug={activeRoom.slug}
                  post={post?.id ?? null}
                  state={activeState}
                  direct={activeRoom.scope === "direct"}
                  change={changeConversation}
                  onHidden={leaveHiddenConversation}
                  onShow={(found: FoundMessage) => showMessageIn(activeRoom.slug, found)}
                />

                {roomError ? <p className={styles.errorNotice} role="alert">{roomError}</p> : null}

                {showsPosts ? <Board key={activeRoom.slug} roomSlug={activeRoom.slug} writable={mayWrite} signal={boardSignal} drafts={boardDrafts} onOpen={(next) => void openRoom(activeRoom.slug, false, next)} /> : (
                <div
                  ref={historyViewportRef}
                  className={look.history}
                  data-chat-history
                  onScroll={updateHistoryFollowState}
                  aria-live="polite"
                  aria-busy={roomLoadState === "loading"}
                >
                  {roomLoadState === "loading" ? (
                    <div className={styles.centerState}><span className={styles.loadingMark} aria-hidden="true" />Loading conversation…</div>
                  ) : roomLoadState === "error" ? (
                    <div className={styles.centerState}>This conversation could not be loaded. Use Refresh Messages to try again.</div>
                  ) : messages.length === 0 ? (
                    <div className={styles.centerState}>
                      <strong>No messages yet</strong>
                      <span>Begin the conversation when you are ready.</span>
                    </div>
                  ) : (
                    <>
                      {hasOlder ? (
                        <div className={styles.olderControl}>
                          <button type="button" onClick={() => void loadOlderMessages()} disabled={loadingOlder || !olderCursor}>
                            {loadingOlder ? "Loading older messages…" : "Load Older Messages"}
                          </button>
                        </div>
                      ) : null}
                      <ol className={look.messageList}>
                        {messages.map((message, index) => {
                          const quote = message.extra?.reply;
                          const username = message.extra?.username;
                          return (
                          <li
                            key={message.id}
                            data-message-id={message.id}
                            className={`${look.message} ${message.isOwn ? look.ownMessage : ""} ${message.deleted ? look.deletedMessage : ""} ${confirmDeleteId === message.id || editingId === message.id || reportingId === message.id ? look.messageConfirming : ""}`}
                            aria-label={message.isOwn ? "Your message" : `Message from ${message.authorName}`}
                          >
                            {!campaignHome ? <DayRule at={message.createdAt} after={messages[index - 1]?.createdAt} /> : null}
                            <div className={look.messageMeta}>
                              {username && !campaignHome
                                ? <button type="button" className={look.author} onClick={() => showPerson(`@${username}`)}>{message.authorName}</button>
                                : <strong>{message.isOwn ? `${message.authorName} · You` : message.authorName}</strong>}
                              <LocalChatTime isoValue={message.createdAt} timeOnly={!campaignHome} />
                              {message.extra?.editedAt ? <span>edited</span> : null}
                              {!message.deleted && (mayWrite || message.canDelete || !message.isOwn) ? (
                                <MessageMenu author={message.authorName}>
                                  {mayWrite ? <button type="button" onClick={() => { setAnswering({ id: message.id, author: message.authorName, text: message.content ?? "" }); composerRef.current?.focus({ preventScroll: true }); }}>Reply</button> : null}
                                  {mayWrite && message.isOwn ? <button type="button" onClick={() => { cancelDeleteConfirmation(); setReportingId(null); setEditingId(message.id); }}>Edit</button> : null}
                                  {message.canDelete ? <button type="button" onClick={() => beginDeleteConfirmation(message.id)}>{message.isOwn ? "Delete" : "Remove"}</button> : null}
                                  {!message.isOwn ? <button type="button" onClick={() => { cancelDeleteConfirmation(); setEditingId(null); setReportingId(message.id); }}>Report</button> : null}
                                </MessageMenu>
                              ) : null}
                            </div>
                            {quote ? quote.id === null
                              ? <span className={extras.quote}>The message this answers is no longer here.</span>
                              : <button type="button" className={extras.quote} onClick={() => void showMessage(quote.id!).then(setWorkspaceNotice)}><strong>{quote.author}</strong> {quote.text}</button> : null}
                            {message.deleted ? (
                              <p className={look.removedText}>Message removed</p>
                            ) : editingId === message.id ? (
                              <EditMessage content={message.content ?? ""} title={message.extra?.title ?? null} limit={CHAT_CONTENT_MAX_LENGTH} onSave={(content, title) => saveEdit(message, content, title)} onCancel={() => setEditingId(null)} />
                            ) : (
                              <p className={look.messageContent}><MessageText>{message.content}</MessageText></p>
                            )}
                            {confirmDeleteId === message.id && message.canDelete && !message.deleted ? (
                              <div className={look.messageActions}>
                                <div className={styles.deleteConfirm}>
                                  <strong>{message.isOwn ? "Delete your message?" : "Remove this message as moderator?"}</strong>
                                  {!message.isOwn ? (
                                    <label className={styles.moderationReason}>
                                      <span>Reason for removal</span>
                                      <input
                                        type="text"
                                        value={moderationReason}
                                        onChange={(event) => setModerationReason(event.target.value)}
                                        maxLength={CHAT_DELETION_REASON_MAX_LENGTH}
                                        disabled={deletingMessageId !== null}
                                        aria-describedby={`moderation-reason-${message.id}`}
                                        autoFocus
                                      />
                                      <small id={`moderation-reason-${message.id}`}>
                                        Required · {moderationReason.length} / {CHAT_DELETION_REASON_MAX_LENGTH}
                                      </small>
                                    </label>
                                  ) : null}
                                  <span className={styles.deleteConfirmButtons}>
                                    <button
                                      type="button"
                                      onClick={() => void deleteMessage(message)}
                                      disabled={deletingMessageId !== null || (!message.isOwn && !moderationReason.trim())}
                                    >
                                      {deletingMessageId === message.id ? "Removing…" : "Confirm"}
                                    </button>
                                    <button type="button" onClick={cancelDeleteConfirmation} disabled={deletingMessageId !== null}>Cancel</button>
                                  </span>
                                </div>
                              </div>
                            ) : null}
                            {reportingId === message.id ? (
                              <div className={look.messageActions}>
                                <ReportMessage messageId={message.id} roomSlug={activeRoom.slug} author={message.authorName} onCancel={() => setReportingId(null)} onDone={(notice, blocked) => void finishReport(notice, blocked)} />
                              </div>
                            ) : null}
                          </li>
                          );
                        })}
                      </ol>
                    </>
                  )}
                </div>
                )}

                {showsPosts ? null : <JumpToLatest show={!atNewest && messages.length > 0} onJump={jumpToLatest} />}
                {messageError ? <p className={styles.errorNotice} role="alert">{messageError}</p> : null}
                {activeRoom.archived ? (
                  <div className={look.archivedComposerNotice} role="status">
                    <strong>Archived conversation</strong>
                    <span>History remains available, but this room no longer accepts new messages.</span>
                  </div>
                ) : activeState?.staffOnly ? (
                  <div className={look.archivedComposerNotice} role="status">
                    <strong>Announcements</strong>
                    <span>Only staff write here. Everyone can read it.</span>
                  </div>
                ) : showsPosts ? null : post && !post.open ? (
                  <div className={look.archivedComposerNotice} role="status">
                    <strong>This post was removed</strong>
                    <span>Its replies stay here to read.</span>
                  </div>
                ) : roomLoadState !== "empty" ? (
                  <form className={look.composer} onSubmit={submitComposer}>
                    {answering ? (
                      <div className={extras.replying}>
                        <span className={extras.quote}>Replying to <strong>{answering.author}</strong> {answering.text}</span>
                        <button type="button" onClick={() => setAnswering(null)}>Cancel reply</button>
                      </div>
                    ) : null}
                    <label htmlFor="chat-message">{post ? "Reply to this post" : `Message ${roomMetadata.title}`}</label>
                    <div className={look.composerInputRow}>
                      <textarea
                        ref={composerRef}
                        id="chat-message"
                        value={draft}
                        onChange={changeDraft}
                        onKeyDown={composerKeyDown}
                        maxLength={CHAT_CONTENT_MAX_LENGTH}
                        rows={campaignHome ? 3 : 2}
                        disabled={submitting || roomLoadState === "loading"}
                        aria-describedby="chat-message-guidance chat-message-count chat-composer-error"
                        placeholder={post ? "Write a reply…" : "Write a message…"}
                      />
                      <button type="submit" disabled={submitting || roomLoadState !== "ready" || !/\S/u.test(draft)}>
                        {submitting ? "Sending…" : "Send"}
                      </button>
                    </div>
                    <div className={look.composerFooter}>
                      <EmojiPicker onPick={addEmoji} disabled={submitting} />
                      <span id="chat-message-guidance">Enter sends · Shift+Enter adds a new line</span>
                      <span id="chat-message-count" className={draft.length === CHAT_CONTENT_MAX_LENGTH ? styles.counterLimit : ""}>{draft.length} / {CHAT_CONTENT_MAX_LENGTH}</span>
                    </div>
                    <p id="chat-composer-error" className={styles.inlineError} role={composerError ? "alert" : undefined}>{composerError ?? ""}</p>
                  </form>
                ) : null}
              </>
            ) : (
              <div className={styles.noRoomState}>
                <p className={styles.eyebrow}>No conversation selected</p>
                <h2>The paths are quiet</h2>
                <p>No Chat rooms are currently available for this account.</p>
                <Link href="/access">Return to Paths</Link>
              </div>
            )}
          </section>

          {commons ? (
            <aside className={look.people} aria-label="People and privacy">
              <PeoplePanel
                initial={commons.people}
                initialFind={commons.find}
                side={side}
                pulse={pulse}
                onSide={setSide}
                onMessage={openDirectConversation}
                onVisit={(notice) => void visitNotice(notice)}
                onBlocked={() => void reloadAfterBlock()}
                onRead={() => void refreshPulse()}
              />
            </aside>
          ) : null}
        </div>
      </div>

      {directPanelOpen ? (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && closeDirectPanel()}>
          <section
            className={styles.directPanel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-direct-title"
            onKeyDown={(event) => event.key === "Escape" && closeDirectPanel()}
          >
            <div className={styles.directPanelHeader}>
              <div>
                <p className={styles.eyebrow}>Direct Messages</p>
                <h2 id="new-direct-title">Start a Conversation</h2>
              </div>
              <button type="button" onClick={closeDirectPanel} aria-label="Close new message panel">Close</button>
            </div>
            <p className={styles.directIntro}>Find a Serrian Tide User by their visible display name and open a private conversation.</p>
            <form onSubmit={searchDirectUsers} className={styles.directSearchForm}>
              <label htmlFor="direct-user-search">Search visible username</label>
              <div>
                <input
                  ref={directSearchRef}
                  id="direct-user-search"
                  value={directSearch}
                  onChange={(event) => {
                    setDirectSearch(event.target.value);
                    setDirectError(null);
                  }}
                  maxLength={100}
                  autoComplete="off"
                  placeholder="Enter at least two characters"
                  disabled={directSearching || directOpeningUserId !== null}
                />
                <button type="submit" disabled={directSearching || directOpeningUserId !== null || directSearch.trim().length < 2}>
                  {directSearching ? "Searching…" : "Search"}
                </button>
              </div>
              <p>Search requires at least two characters. Only visible display names are shown.</p>
            </form>
            {directError ? <p className={styles.errorNotice} role="alert">{directError}</p> : null}
            <div className={styles.directResults} aria-live="polite" aria-busy={directSearching}>
              {directSearching ? (
                <p>Searching for a Serrian Tide user…</p>
              ) : directResults === null ? (
                <p>Search by visible username to begin.</p>
              ) : directResults.length === 0 ? (
                <p>No users matched that search.</p>
              ) : (
                <ul>
                  {directResults.map((resultUser) => (
                    <li key={resultUser.userId}>
                      <button
                        type="button"
                        onClick={() => void openDirectConversation(resultUser)}
                        disabled={directOpeningUserId !== null}
                      >
                        <span>{resultUser.displayName}</span>
                        <span>{directOpeningUserId === resultUser.userId ? "Opening…" : "Open conversation"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
