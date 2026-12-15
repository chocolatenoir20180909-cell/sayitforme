import type {
  GenerateRequestBody,
  GenerateResponseBody,
  ReplyOption,
  SceneType,
  StrategyId,
  StrategyName,
  ToneType,
} from '../types';

/**
 * Built-in local response engine for SayItForMe.
 * Produces the exact same GenerateResponseBody shape as the Cloudflare Worker,
 * so the UI works end-to-end with no network and no API key.
 * All copy stays inside "communication coach" territory (everyday wording help only).
 */

const STRATEGY_NAMES: Record<StrategyId, StrategyName> = {
  A: 'The Bridge Builder',
  B: 'The Clear Boundary',
  C: 'The Short Walk-Away',
};

export const TONE_TAGS: Record<ToneType, Record<StrategyId, string>> = {
  polite: {
    A: 'Warm & Collaborative',
    B: 'Calm & Clear',
    C: 'Polite Walk-Away',
  },
  firm: {
    A: 'Keep Good Terms',
    B: 'Firm & Solution-Oriented',
    C: 'Decisive & Direct',
  },
  assertive: {
    A: 'Firm but Open',
    B: 'Uncompromising Standards',
    C: 'Final Boundary',
  },
};

interface StrategyReplies {
  A: string;
  B: string;
  C: string;
}

interface FollowUpRound {
  summary: string;
  replies: StrategyReplies;
}

interface SceneMock {
  summary: string;
  replies: Record<ToneType, StrategyReplies>;
  followUps: FollowUpRound[];
}

const SCENE_MOCKS: Record<SceneType, SceneMock> = {
  rent: {
    summary:
      'Your landlord is pushing a rent increase or holding back part of your deposit without a clear breakdown. Anchor on your payment history and ask for a specific, written number.',
    replies: {
      polite: {
        A: `Hi, thanks for the note — I really appreciate you being upfront. I love living here and want to keep things smooth. Would you be open to splitting the difference? A smaller adjustment would fit my budget much better while still letting me stay long-term.`,
        B: `Hi, thanks for reaching out. I've compared a few similar units nearby, and the proposed change is above what comparable apartments are asking. I've always paid on time and taken good care of the place, so I'd like to keep the current rate or agree to a modest, clearly capped adjustment. Happy to sign a new lease this week if we can make that work.`,
        C: `Hi, thanks for the update. A change of that size doesn't fit my budget right now. If the new terms are firm, that's okay — please let me know the move-out steps and timeline so I can plan accordingly.`,
      },
      firm: {
        A: `Hi, thanks for the message. I want to find a workable middle ground. I've been a reliable tenant and I'd prefer to stay, so I'd like to propose a smaller adjustment rather than the full amount. Could we settle on a number that works for both of us?`,
        B: `Hi, thanks for the message. The change you proposed doesn't match the condition of the unit or current rates for comparable places nearby. I'm happy to continue the lease at the current rent, or agree to a capped adjustment that reflects the market. Please confirm which option you'd like to go with by Friday.`,
        C: `Hi, I received your notice. I can't agree to that amount. If you're not open to keeping the rent at the current rate or a smaller adjustment, please confirm in writing that I should begin preparing for move-out and the exact deposit return timeline.`,
      },
      assertive: {
        A: `Hi, thanks for the notice. I'd like us to resolve this quickly and fairly. I'm willing to discuss a reasonable adjustment, but the figure you shared is not workable. Let's agree on a smaller, fixed increase and put it in writing.`,
        B: `Hi, I've reviewed your notice and compared it with comparable rentals in the area. The proposed change is above market, and I've maintained the unit in excellent condition with a clean payment history. I will not accept the full amount. Please confirm in writing that we can renew at the current rent or with a clearly capped adjustment — otherwise I'll need a written breakdown of the basis for the change.`,
        C: `Hi, the proposed amount is not acceptable to me. I'm prepared to move on if the current rent or a fair capped adjustment isn't an option. Please send the move-out instructions and the deposit return schedule in writing.`,
      },
    },
    followUps: [
      {
        summary:
          'They replied with a counter-offer or a pushback. Acknowledge their point, then restate one concrete option so the conversation keeps moving.',
        replies: {
          A: `Thanks for coming back to me — I hear where you're coming from. I'd still like to make this work for both of us. Could we meet at a smaller step this year and revisit it next year? I'm ready to confirm today if we can agree on that.`,
          B: `Thanks for your reply. I understand your position, but the number still doesn't work for my budget. I can commit to a smaller, fixed adjustment starting next month if you can confirm by Friday — otherwise I'll need to keep my current rate and revisit the conversation.`,
          C: `Thanks for getting back to me. If that's your final number, I understand. I'll need to plan accordingly, so please send the move-out checklist and confirm the deposit return timeline in writing.`,
        },
      },
      {
        summary:
          'They are holding firm. Keep your bottom line clear and calm — no need to raise your voice, just close the loop.',
        replies: {
          A: `I appreciate you being direct. I want to find a fair landing spot rather than walk away. Here's my final offer: a smaller adjustment than you proposed, confirmed in writing today. Can you work with that?`,
          B: `Understood. I've considered your position carefully, and my offer stands: the current rent or a modest capped adjustment. I'm ready to sign today if you can confirm in writing. If not, please let me know the next steps.`,
          C: `Thanks for confirming. Since we can't agree on a fair number, I'll proceed with moving out. Please send the written move-out steps and the date my deposit will be returned.`,
        },
      },
    ],
  },

  refund: {
    summary:
      'A company is stalling or refusing a refund. You have a clean paper trail — use short, dated messages that ask for one clear action.',
    replies: {
      polite: {
        A: `Hi team, thanks for your help so far. I understand policies take time, and I'd really like to resolve this without going back and forth. Could you check my account again and let me know if a refund or credit is possible? I'm happy to provide any details you need.`,
        B: `Hi, thanks for your response. I'd like to clarify my request: I'm asking for a full refund of $89.99 for the charge on the 14th under your stated cancellation policy. I have the confirmation email and my cancellation timestamp ready to share. Please confirm the refund status in writing within 3 business days.`,
        C: `Hi, I've asked twice and haven't received a clear answer. Please either process the refund or tell me in writing why it's being denied, referencing the specific policy. If we can't resolve this here, I'll share my experience in a public review and file a complaint with my card issuer.`,
      },
      firm: {
        A: `Hi, thanks for your reply. I'd like to keep this simple and friendly. My cancellation was submitted on time and I have the confirmation to show it. Could you take another look and let me know if we can process the refund this week?`,
        B: `Hi, thanks for following up. My cancellation was submitted on the 14th at 9:12 AM, which falls within your stated refund window. I'm requesting the full $89.99 back to my original payment method. Please confirm once it's processed, or provide the specific policy wording you're relying on.`,
        C: `Hi, I've been patient, but I need a clear resolution. Please process the full refund within 3 business days. If that isn't possible, send me a written denial that cites the exact policy — I'll take it from there and share my feedback publicly.`,
      },
      assertive: {
        A: `Hi, I'd like to resolve this directly and quickly. The service wasn't what was described and I canceled within the stated window. Please review my request one more time and confirm whether a refund can be issued this week.`,
        B: `Hi, this is my third message about the $89.99 charge from the 14th. I canceled within your stated window and have the confirmation screenshot. Please issue the full refund to my original payment method within 3 business days, or send a written denial citing the exact policy you're applying.`,
        C: `Hi, I've given this several chances to be resolved. I'm requesting a full refund within 3 business days. If I don't receive it, I'll dispute the charge with my card issuer and leave a detailed public review. Please confirm which path you're choosing.`,
      },
    },
    followUps: [
      {
        summary:
          'They are pushing back with policy language or offering store credit. Stay polite, repeat the one action you want, and ask for escalation.',
        replies: {
          A: `Thanks for checking. I understand you're following your process. I'd still prefer a full refund rather than credit — could you escalate this to a supervisor who can approve it? I'm happy to wait for a callback.`,
          B: `Thanks for the reply. A partial credit doesn't resolve this for me. I canceled within the stated window and have proof, so I'm still requesting the full $89.99 back to my original payment method. Please confirm the refund or escalate it to someone who can approve it.`,
          C: `Thanks for the update. I've heard the policy explanation, but my request stands: a full refund within 3 business days. If that's not possible, please send a written denial so I can move forward with the next step.`,
        },
      },
      {
        summary:
          'They made a near-final offer. Decide the smallest outcome you will accept, then close the conversation cleanly.',
        replies: {
          A: `I appreciate you working with me on this. If a full refund truly isn't possible, I could accept a refund of the unused portion as a final resolution — provided it's confirmed in writing today. Does that work?`,
          B: `Thanks for the offer. I can accept a full refund as originally requested, or the unused portion plus written confirmation that no further charges will occur. Please confirm in writing which one you're approving.`,
          C: `Understood. Since we can't reach a fair resolution, I'll proceed with disputing the charge with my card issuer and sharing my experience in a public review. Please consider this my final message on the matter.`,
        },
      },
    ],
  },

  marketplace: {
    summary:
      'A buyer or seller is lowballing, stalling, or trying to renegotiate at the last minute. Keep the price anchored to the listing and give one simple next step.',
    replies: {
      polite: {
        A: `Hi! Thanks for your interest. I think we're close — I can't do that price, but I could meet you partway if you can pick up today. Would that work for you?`,
        B: `Hi, thanks for your offer. The item is in great condition and priced fairly compared with similar listings. I can do the listed price minus a small discount if you can pick up by tomorrow evening; otherwise I'll keep it at the listing price. Let me know which works for you.`,
        C: `Hi, thanks for reaching out. That offer is lower than I can accept, so I'll pass for now. If you change your mind about the listed price, feel free to message me again.`,
      },
      firm: {
        A: `Hi, thanks for the offer. I'd like to make a deal that feels fair to both of us. I can come down a little if you can meet me halfway and pick up this week — would that work?`,
        B: `Hi, thanks for your message. My price already reflects the item's condition and recent sales for the same model. I'm firm at the listed price, or I can do a small discount for a same-day pickup. Let me know if you'd like to move forward.`,
        C: `Hi, thanks for your interest. That's below what I can accept. The price is firm at the listing amount — if that doesn't work for you, no hard feelings and good luck with your search.`,
      },
      assertive: {
        A: `Hi, thanks for getting back to me. I'm open to a quick, fair deal: a small reduction for a same-day pickup, nothing lower. Does that work for you?`,
        B: `Hi, the price is already set based on the item's condition and current listings. I won't be lowering it further. If you want it, please confirm a pickup time today and I'll hold it for you until then.`,
        C: `Hi, thanks for the offer, but that number doesn't work for me. I'm not negotiating further — the listing price stands. If you're not interested at that price, I'll move on to the next buyer.`,
      },
    },
    followUps: [
      {
        summary:
          'They are pushing for a lower price or stalling on pickup. Restate your terms in one short message with a clear deadline.',
        replies: {
          A: `Thanks for getting back to me. I hear you, and I do want this to work. Here's the best I can do: the listed price minus a small discount if you can pick up today. Would that seal it?`,
          B: `Thanks for your reply. I've already factored condition and comparable listings into the price, so I can't go lower than my last offer. If you can confirm pickup today, I'll hold it for you; otherwise I'll offer it to the next person in line.`,
          C: `Thanks for the response. My price is final, so I'll pass on the lower offer. If you change your mind, the listing will stay up until it's sold.`,
        },
      },
      {
        summary: 'One last pushback. Keep it short and protect your bottom line.',
        replies: {
          A: `I appreciate you staying in touch. I'd rather sell it to you than start over, so here's my final number — the same as before, with pickup today. Let me know if you're in.`,
          B: `Understood. My final price is the one I sent, with pickup by tomorrow. If that works, send me a time and I'll confirm; if not, I'll move on.`,
          C: `Thanks for the back and forth. I'm not able to go lower, so I'll pass. Good luck with your search.`,
        },
      },
    ],
  },

  work: {
    summary:
      'A colleague or manager is pushing extra work, weekend overtime, or shifting blame onto you. Acknowledge the ask, then protect your capacity with a concrete alternative.',
    replies: {
      polite: {
        A: `Hi, thanks for thinking of me for this. I want to help where I can, but my plate is already full this week. Could we look at priorities together and see what can move so this gets done properly?`,
        B: `Hi, thanks for looping me in. I can take this on if we adjust my current deadlines or bring in extra support. Which of my existing tasks should be deprioritized so this gets the attention it needs?`,
        C: `Hi, thanks for asking. I don't have capacity to take this on right now without risking my current deliverables. I'd suggest we revisit it next week or assign it to someone with bandwidth.`,
      },
      firm: {
        A: `Hi, thanks for the heads-up. I'm happy to support, but I can't absorb another full task without dropping something. Could we agree on what gets paused or shared so the quality doesn't slip?`,
        B: `Hi, thanks for the request. My workload is already at capacity through this deadline. I can take this on if we push back one of my current deliverables or split the task — otherwise I'll need to pass it to someone else. Let me know how you'd like to proceed.`,
        C: `Hi, thanks for thinking of me. I won't be able to take this on — my current priorities are already committed. Please count me out for this one unless one of my existing deadlines is removed.`,
      },
      assertive: {
        A: `Hi, thanks for the message. I want to be direct but constructive: I can help only if we shift one of my current deadlines or bring in another person. Which would you prefer?`,
        B: `Hi, thanks for the request. I've reviewed my workload and I'm at full capacity. I won't be taking on additional tasks outside my current priorities unless one of them is formally deprioritized. Please confirm in writing how you'd like to reassign this.`,
        C: `Hi, I need to be clear: I won't be available for this, and I won't be reachable over the weekend. My current priorities are already set. Please assign this to someone else or plan for it next week.`,
      },
    },
    followUps: [
      {
        summary:
          'They are framing it as a quick favor or pushing back. Reaffirm the boundary and offer one workable path.',
        replies: {
          A: `Thanks for understanding. I do want to be a team player, so here's what I can do: I can help with the urgent part today if we move my other deadline to next week. Would that work?`,
          B: `Thanks for the reply. I understand it feels like a small ask, but my capacity hasn't changed. I can take it on if one of my current deadlines moves or someone else handles half — otherwise I'll need to stick to my current priorities.`,
          C: `Thanks for the follow-up. My answer is the same: I can't take this on with my current workload. I'm happy to help next week if it's still open.`,
        },
      },
      {
        summary:
          'They want a final commitment. Close with a clear, professional answer and leave the door open for next week.',
        replies: {
          A: `I appreciate you hearing me out. Let's agree on what I can realistically deliver: the urgent piece today, and the rest next week once my current deadline is done. Does that work for you?`,
          B: `Thanks for following up. My position is unchanged: I can only take this on if one of my existing priorities is removed. Please confirm in writing which task should be deprioritized, or reassign this one.`,
          C: `Thanks for the message. I've said no to this one, and that's final for this week. I'll be offline over the weekend. Let's pick it up on Monday if it's still a priority.`,
        },
      },
    ],
  },
};

function extractAmount(text?: string): string | null {
  if (!text) return null;
  const match = text.match(/\$\s?([\d,]+(?:\.\d{1,2})?)/);
  return match ? match[1] : null;
}

function buildOptions(replies: StrategyReplies, tone: ToneType): [ReplyOption, ReplyOption, ReplyOption] {
  const ids: StrategyId[] = ['A', 'B', 'C'];
  const safeTags = TONE_TAGS[tone] ?? TONE_TAGS.firm;
  return ids.map((id) => ({
    id,
    strategy: STRATEGY_NAMES[id],
    tag: safeTags[id],
    reply: replies[id],
  })) as [ReplyOption, ReplyOption, ReplyOption];
}

/**
 * Mirrors POST /api/generate but resolves locally after a short "thinking" delay.
 * `turn` is derived from history length: 0 = first round, 1+ = follow-up rounds.
 */
export async function generateMockResponse(payload: GenerateRequestBody): Promise<GenerateResponseBody> {
  await new Promise((resolve) => setTimeout(resolve, 850));

  const mock = SCENE_MOCKS[payload.scene] ?? SCENE_MOCKS.rent;
  const tone = payload.tone ?? 'firm';
  const turn = Math.floor((payload.history?.length ?? 0) / 2);

  if (turn <= 0) {
    const amount = extractAmount(payload.text);
    const summary = amount
      ? `${mock.summary} Key figure spotted in the thread: $${amount}.`
      : mock.summary;
    return {
      summary,
      options: buildOptions(mock.replies[tone] ?? mock.replies.firm, tone),
    };
  }

  const index = Math.min(turn, mock.followUps.length) - 1;
  const followUp = mock.followUps[index];
  return {
    summary: followUp.summary,
    options: buildOptions(followUp.replies, tone),
  };
}
