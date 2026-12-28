import React, { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Flag,
  MessageSquare,
  Send,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import type { ChatMessage, ConnectionItem, UserWithProfile } from '../types';

interface Props {
  activeUser: UserWithProfile;
  isSignedIn: boolean;
  onSignIn: () => void;
  connections: ConnectionItem[];
  onRefreshConnections: () => void;
  getIdToken: () => Promise<string | null>;
}

export const ConnectionsAndChat: React.FC<Props> = ({
  activeUser,
  isSignedIn,
  onSignIn,
  connections,
  onRefreshConnections,
  getIdToken,
}) => {
  const [selectedPartner, setSelectedPartner] = useState<UserWithProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [msgText, setMsgText] = useState('');
  const [sending, setSending] = useState(false);

  const [feedbackModal, setFeedbackModal] = useState<{
    target: UserWithProfile;
    kind: 'match_feedback' | 'report';
  } | null>(null);
  const [fbRating, setFbRating] = useState(5);
  const [fbOutcome, setFbOutcome] = useState('matched_well');
  const [fbComment, setFbComment] = useState('');
  const [fbNotice, setFbNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedPartner && connections.length > 0) {
      const firstAccepted = connections.find((c) => c.status === 'accepted' && c.otherUser);
      if (firstAccepted?.otherUser) {
        setSelectedPartner(firstAccepted.otherUser);
      } else if (connections[0]?.otherUser) {
        setSelectedPartner(connections[0].otherUser);
      }
    }
  }, [connections, selectedPartner]);

  useEffect(() => {
    const loadThread = async () => {
      if (!isSignedIn || !selectedPartner) return;
      setLoadingChat(true);
      try {
        const token = await getIdToken();
        const res = await fetch(`/api/messages/${selectedPartner.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setMessages(data.messages || []);
        }
      } finally {
        setLoadingChat(false);
      }
    };
    loadThread();
  }, [isSignedIn, selectedPartner, getIdToken]);

  const handleUpdateConnection = async (connId: number, status: 'accepted' | 'rejected' | 'blocked') => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch(`/api/connections/${connId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      onRefreshConnections();
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartner || !msgText.trim() || sending) return;
    setSending(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          receiverId: selectedPartner.id,
          content: msgText.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setMessages((prev) => [...prev, data.message]);
        setMsgText('');
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackModal) return;
    const token = await getIdToken();
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        targetUserId: feedbackModal.target.id,
        kind: feedbackModal.kind,
        rating: feedbackModal.kind === 'match_feedback' ? fbRating : null,
        outcome: feedbackModal.kind === 'report' ? 'safety_report' : fbOutcome,
        comment: fbComment,
      }),
    });
    if (res.ok) {
      setFbNotice(
        feedbackModal.kind === 'report'
          ? 'Safety report logged for Admin review.'
          : 'Match feedback recorded for Recommendation Learning.'
      );
      setFeedbackModal(null);
      setFbComment('');
    }
  };

  if (!isSignedIn) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-4">
        <UserCheck className="w-8 h-8 text-teal-700 dark:text-teal-400 mx-auto" />
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Sign in to manage connections and messages
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Send connection requests, accept matches, message prospective roommates, and submit feedback securely with your Google account.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 text-sm font-medium bg-teal-700 dark:bg-teal-600 text-white rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Roommate Connections &amp; Messaging</p>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
          Requests, Conversations &amp; Feedback
        </h2>
      </div>

      {fbNotice && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm rounded-lg">
          {fbNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Your Connections</h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{connections.length} total</span>
          </div>

          {connections.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No connection requests yet. Click Connect on any roommate card in Discover.
            </div>
          ) : (
            connections.map((conn) => {
              const other = conn.otherUser;
              if (!other) return null;
              const isSelected = selectedPartner?.id === other.id;
              return (
                <div
                  key={conn.id}
                  onClick={() => setSelectedPartner(other)}
                  className={`p-4 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-slate-50 dark:bg-slate-800/80'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{other.fullName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {other.occupation} · {other.preferredLocality}
                      </div>
                      <div className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-1">
                        {conn.compatibilityScore}% Match · {conn.conflictRisk} Risk · Status: {conn.status}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {conn.status === 'pending' && conn.direction === 'received' && (
                        <>
                          <button
                            type="button"
                            title="Accept"
                            onClick={() => handleUpdateConnection(conn.id, 'accepted')}
                            className="p-1.5 bg-teal-700 dark:bg-teal-600 text-white rounded-md hover:bg-teal-800 dark:hover:bg-teal-500"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Reject"
                            onClick={() => handleUpdateConnection(conn.id, 'rejected')}
                            className="p-1.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        title="Give match feedback"
                        onClick={() => {
                          setFeedbackModal({ target: other, kind: 'match_feedback' });
                          setFbNotice(null);
                        }}
                        className="p-1.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Report user"
                        onClick={() => {
                          setFeedbackModal({ target: other, kind: 'report' });
                          setFbNotice(null);
                        }}
                        className="p-1.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-md hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                      {conn.status !== 'blocked' && (
                        <button
                          type="button"
                          title="Block user"
                          onClick={() => handleUpdateConnection(conn.id, 'blocked')}
                          className="p-1.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-md hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[500px]">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {selectedPartner ? `Conversation with ${selectedPartner.fullName}` : 'Select a Roommate'}
              </h3>
            </div>
            {selectedPartner && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedPartner.preferredLocality} · {selectedPartner.city}
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {!selectedPartner ? (
              <div className="text-sm text-slate-500 dark:text-slate-400 text-center my-auto pt-20">
                Select a connection on the left to start chatting.
              </div>
            ) : loadingChat ? (
              <div className="text-xs text-slate-500 dark:text-slate-400">Loading conversation...</div>
            ) : messages.length === 0 ? (
              <div className="text-sm text-slate-500 dark:text-slate-400 text-center pt-20">
                No messages yet with {selectedPartner.fullName}. Say hello and discuss move-in dates or apartment tours.
              </div>
            ) : (
              messages.map((m) => {
                const isMine = m.senderId === activeUser.id;
                return (
                  <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[75%] px-4 py-2.5 rounded-xl text-sm ${
                        isMine
                          ? 'bg-teal-700 dark:bg-teal-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
            <input
              type="text"
              disabled={!selectedPartner}
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder={
                selectedPartner
                  ? `Message ${selectedPartner.fullName}...`
                  : 'Select a connection first...'
              }
              className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-500 disabled:bg-slate-50 dark:disabled:bg-slate-900"
            />
            <button
              type="submit"
              disabled={!selectedPartner || !msgText.trim() || sending}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-teal-600 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>

      {feedbackModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {feedbackModal.kind === 'report'
                  ? `Report ${feedbackModal.target.fullName}`
                  : `Match Feedback for ${feedbackModal.target.fullName}`}
              </h3>
              <button
                type="button"
                onClick={() => setFeedbackModal(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitFeedback} className="space-y-3">
              {feedbackModal.kind === 'match_feedback' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Prediction Accuracy Rating ({fbRating}/5)
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={fbRating}
                      onChange={(e) => setFbRating(Number(e.target.value))}
                      className="w-full accent-teal-700 dark:accent-teal-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Outcome</label>
                    <select
                      value={fbOutcome}
                      onChange={(e) => setFbOutcome(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                    >
                      <option value="matched_well">Matched Well</option>
                      <option value="schedule_clash">Schedule Clash</option>
                      <option value="cleanliness_issue">Cleanliness Issue</option>
                      <option value="budget_mismatch">Budget Mismatch</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {feedbackModal.kind === 'report' ? 'Reason for Safety Report' : 'Feedback Notes'}
                </label>
                <textarea
                  required
                  rows={3}
                  value={fbComment}
                  onChange={(e) => setFbComment(e.target.value)}
                  placeholder="Provide specific details..."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFeedbackModal(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 text-xs font-medium text-white rounded-lg ${
                    feedbackModal.kind === 'report'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500'
                  }`}
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
