// Only 420 was verified in a recording; 400, 440 and 3110 are assumed to share its ban/pick layout.
export const DRAFT_QUEUE_IDS: ReadonlySet<number> = new Set([400, 420, 440, 3110]);

export const isDraftQueue = (queueId: number): boolean => DRAFT_QUEUE_IDS.has(queueId);
