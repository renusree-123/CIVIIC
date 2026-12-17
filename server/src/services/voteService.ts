import mongoose from 'mongoose';
import { AppError } from '../middleware/errorHandler.js';
import { Issue, Vote } from '../models/index.js';

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

/**
 * Atomically creates a Vote and increments Issue.voteCount inside a MongoDB transaction.
 * Rejects duplicate votes with 409 Conflict and rolls back on any failure.
 */
export async function castUpvote(
  issueId: string,
  voterId: string,
): Promise<{ issueId: string; voteCount: number }> {
  const session = await mongoose.startSession();
  let finalVoteCount: number | undefined;

  try {
    await session.withTransaction(async () => {
      const issueExists = await Issue.exists({ _id: issueId }).session(session);
      if (!issueExists) {
        throw new AppError('Issue not found', 404);
      }

      try {
        await Vote.create([{ issueId, voterId }], { session });
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          throw new AppError('You have already upvoted this issue', 409);
        }
        throw err;
      }

      const updatedIssue = await Issue.findByIdAndUpdate(
        issueId,
        { $inc: { voteCount: 1 } },
        { new: true, session },
      );

      if (!updatedIssue) {
        throw new Error('Failed to increment issue voteCount');
      }

      finalVoteCount = updatedIssue.voteCount;
    });

    if (finalVoteCount === undefined) {
      throw new Error('Upvote transaction did not produce a voteCount');
    }

    return {
      issueId,
      voteCount: finalVoteCount,
    };
  } finally {
    await session.endSession();
  }
}

/**
 * Atomically deletes a Vote and decrements Issue.voteCount inside a MongoDB transaction.
 * Prevents voteCount from becoming negative and leaves voteCount unchanged if vote does not exist.
 */
export async function removeUpvote(
  issueId: string,
  voterId: string,
): Promise<{ issueId: string; voteCount: number }> {
  const session = await mongoose.startSession();
  let finalVoteCount: number | undefined;

  try {
    await session.withTransaction(async () => {
      const issueExists = await Issue.exists({ _id: issueId }).session(session);
      if (!issueExists) {
        throw new AppError('Issue not found', 404);
      }

      const deletedVote = await Vote.findOneAndDelete(
        { issueId, voterId },
        { session },
      );

      if (!deletedVote) {
        throw new AppError('Upvote not found for this issue', 404);
      }

      const updatedIssue = await Issue.findOneAndUpdate(
        { _id: issueId, voteCount: { $gt: 0 } },
        { $inc: { voteCount: -1 } },
        { new: true, session },
      );

      if (!updatedIssue) {
        throw new Error('Inconsistent issue voteCount during vote removal');
      }

      finalVoteCount = updatedIssue.voteCount;
    });

    if (finalVoteCount === undefined) {
      throw new Error('Remove-upvote transaction did not produce a voteCount');
    }

    return {
      issueId,
      voteCount: finalVoteCount,
    };
  } finally {
    await session.endSession();
  }
}
