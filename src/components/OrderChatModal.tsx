import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, MessageCircle, X } from 'lucide-react';
import type { DeliveryOrder } from '../types';

interface OrderChatModalProps {
  order: DeliveryOrder;
  isOpen: boolean;
  onClose: () => void;
  currentUserRole?: 'rider' | 'customer' | 'merchant';
  currentUserId?: string;
  currentUserName?: string;
  currentRiderId?: string;
  currentRiderName?: string;
  isHighContrastMode?: boolean;
}

/**
 * The LocalEats delivery API has no participant-authorized chat endpoint yet.
 * Keep the original sheet entry point, but do not use the old browser database,
 * public broadcasts, unscoped stored transcripts or queued messages as fallback.
 * This is deliberately unavailable until a separate verified chat release.
 */
export const OrderChatModal: React.FC<OrderChatModalProps> = ({ isOpen, onClose }) => (
  <AnimatePresence>
    {isOpen && (
      <motion.div
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md pointer-events-auto"
        onClick={event => { event.stopPropagation(); onClose(); }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rider-chat-title"
          onClick={event => event.stopPropagation()}
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 250 }}
          className="w-full sm:max-w-lg h-[92vh] sm:h-[650px] bg-zinc-950 border border-zinc-800/80 rounded-t-3xl sm:rounded-3xl flex flex-col shadow-2xl overflow-hidden font-sans pointer-events-auto relative"
        >
          <div className="p-4 bg-zinc-900/90 border-b border-zinc-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#f59e0b]/10 border border-[#f59e0b]/30 flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5 text-[#f59e0b]" aria-hidden="true" />
              </div>
              <div>
                <h3 id="rider-chat-title" className="font-bold text-sm text-white">Order chat</h3>
                <p className="text-xs text-zinc-400">Unavailable</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close order chat"
              onClick={onClose}
              className="min-h-11 min-w-11 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-xl border border-zinc-700/60 transition-colors flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
              <Lock className="w-6 h-6 text-[#f59e0b]" aria-hidden="true" />
            </div>
            <h4 className="text-lg font-semibold text-white">Chat is temporarily unavailable</h4>
            <p className="max-w-xs text-sm leading-relaxed text-zinc-400">
              Private order messaging will open once secure delivery chat is ready. No messages can be sent or loaded here yet.
            </p>
          </div>
          <div className="p-4 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-11 rounded-xl bg-[#f59e0b] hover:bg-[#d97706] text-zinc-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              Back to order
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
