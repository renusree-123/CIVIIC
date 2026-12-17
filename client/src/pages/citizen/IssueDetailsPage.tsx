import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ComplaintActivityTimeline } from '../../components/ComplaintActivityTimeline';
import { ErrorMessage } from '../../components/ErrorMessage';
import { IssueLocationMap } from '../../components/IssueLocationMap';
import { LoadingIndicator } from '../../components/LoadingIndicator';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { formatCategoryLabel, formatShortDate } from '../../utils/formatters';
import {
  ApiError,
  createIssueCommentRequest,
  fetchIssueActivityRequest,
  fetchIssueByIdRequest,
  fetchIssueCommentsRequest,
  removeUpvoteIssueRequest,
  upvoteIssueRequest,
} from '../../services/api';
import type {
  ComplaintActivityItem,
  IssueComment,
  IssueItem,
} from '../../types/issues';

export function IssueDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const [issue, setIssue] = useState<IssueItem | null>(null);
  const [comments, setComments] = useState<IssueComment[]>([]);
  const [activities, setActivities] = useState<ComplaintActivityItem[]>([]);
  const [isActivityLoading, setIsActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [voteError, setVoteError] = useState<string | null>(null);
  const [isVoting, setIsVoting] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [isCommenting, setIsCommenting] = useState(false);

  const loadActivity = useCallback(async () => {
    if (!id) return;
    setIsActivityLoading(true);
    setActivityError(null);
    try {
      const res = await fetchIssueActivityRequest(id);
      setActivities(res.activities ?? []);
    } catch (err) {
      setActivityError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load complaint activity.',
      );
    } finally {
      setIsActivityLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const issueId = id;
    let isMounted = true;

    async function loadDetails() {
      setIsLoading(true);
      setError(null);
      try {
        const [issueData, commentsData] = await Promise.all([
          fetchIssueByIdRequest(issueId),
          fetchIssueCommentsRequest(issueId),
        ]);
        if (isMounted) {
          setIssue(issueData.issue);
          setComments(commentsData.comments);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Unable to load issue details.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadDetails();

    return () => {
      isMounted = false;
    };
  }, [id]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  async function handleUpvote() {
    if (!issue || isVoting) return;
    setVoteError(null);
    setIsVoting(true);
    try {
      const result = await upvoteIssueRequest(issue.id);
      setIssue({
        ...issue,
        voteCount: result.voteCount,
        hasUpvoted: true,
      });
    } catch (err) {
      setVoteError(
        err instanceof ApiError ? err.message : 'Unable to upvote issue.',
      );
    } finally {
      setIsVoting(false);
    }
  }

  async function handleRemoveUpvote() {
    if (!issue || isVoting) return;
    setVoteError(null);
    setIsVoting(true);
    try {
      const result = await removeUpvoteIssueRequest(issue.id);
      setIssue({
        ...issue,
        voteCount: result.voteCount,
        hasUpvoted: false,
      });
    } catch (err) {
      setVoteError(
        err instanceof ApiError ? err.message : 'Unable to remove upvote.',
      );
    } finally {
      setIsVoting(false);
    }
  }

  async function handleCommentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!issue) return;
    setCommentError(null);

    if (!commentText.trim()) {
      setCommentError('Please enter a comment.');
      return;
    }

    setIsCommenting(true);
    try {
      const { comment } = await createIssueCommentRequest(
        issue.id,
        commentText.trim(),
      );
      setComments((prev) => [...prev, comment]);
      setCommentText('');
    } catch (err) {
      setCommentError(
        err instanceof ApiError ? err.message : 'Unable to post comment.',
      );
    } finally {
      setIsCommenting(false);
    }
  }

  if (isLoading) {
    return (
      <main className="p-6 sm:p-8">
        <LoadingIndicator label="Loading issue details..." fullPage />
      </main>
    );
  }

  if (error || !issue) {
    return (
      <main className="p-6 sm:p-8">
        <div className="max-w-3xl space-y-4">
          <ErrorMessage
            title="Issue unavailable"
            message={error ?? 'Issue not found.'}
          />
          <Link
            to="/issues"
            className="inline-block text-sm font-semibold text-sky-700 hover:underline"
          >
            Back to Public Issues
          </Link>
        </div>
      </main>
    );
  }

  const coords = issue.location.coordinates ?? issue.location.approximateCoordinates;

  return (
    <main className="p-6 sm:p-8">
      <div className="max-w-4xl space-y-6">
        <div className="flex items-center gap-3 text-sm">
          <Link
            to="/issues"
            className="font-medium text-sky-700 hover:underline"
          >
            Public Issues
          </Link>
          <span className="text-slate-400">/</span>
          <span className="truncate text-slate-600">{issue.title}</span>
        </div>

        <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={issue.status} />
                <PriorityBadge priority={issue.priority} />
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {formatCategoryLabel(issue.category)}
                </span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900">
                {issue.title}
              </h1>
              <p className="text-xs text-slate-500">
                Reported {formatShortDate(issue.createdAt)}
                {issue.creator?.name ? ` by ${issue.creator.name}` : ''}
                {issue.department?.name
                  ? ` · Department: ${issue.department.name}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                  {issue.voteCount} {issue.voteCount === 1 ? 'vote' : 'votes'}
                </span>
                {issue.hasUpvoted ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRemoveUpvote}
                    isLoading={isVoting}
                    disabled={isVoting}
                  >
                    Remove Vote
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={handleUpvote}
                    isLoading={isVoting}
                    disabled={isVoting}
                  >
                    ▲ Upvote
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-3">
            <ErrorMessage title="Vote action failed" message={voteError} />
          </div>

          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {issue.description}
          </p>

          <section className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Location
            </h2>
            <p className="mt-1 font-medium text-slate-800">
              {issue.location.address ??
                issue.location.approximateLocation ??
                issue.location.ward ??
                'Location details'}
            </p>
            {issue.location.ward && (
              <p className="mt-0.5 text-xs text-slate-600">
                Ward: {issue.location.ward}
              </p>
            )}
            {coords && (
              <p className="mt-1 text-xs text-slate-600">
                Coordinates: {coords.lat}, {coords.lng}
              </p>
            )}
            <div className="mt-3">
              <IssueLocationMap location={issue.location} title={issue.title} />
            </div>
          </section>

          {issue.images.length > 0 && (
            <section className="mt-6 space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Attached Photos
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {issue.images.map((src, index) => (
                  <img
                    key={src}
                    src={src}
                    alt={`${issue.title} evidence ${index + 1}`}
                    className="h-40 w-full rounded-lg border border-slate-200 object-cover"
                  />
                ))}
              </div>
            </section>
          )}
        </article>

        <ComplaintActivityTimeline
          activities={activities}
          isLoading={isActivityLoading}
          error={activityError}
          onRetry={() => void loadActivity()}
        />

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-semibold text-slate-900">
            Comments ({comments.length})
          </h2>

          {comments.length === 0 ? (
            <p className="text-sm text-slate-500">
              No comments yet. Share an update or observation below.
            </p>
          ) : (
            <ul className="space-y-3">
              {comments.map((comment) => (
                <li
                  key={comment.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {comment.author?.name ?? 'User'}
                    </span>
                    <span>{formatShortDate(comment.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700">
                    {comment.content}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {issue.status === 'closed' ? (
            <p className="rounded-lg bg-slate-100 px-4 py-3 text-xs font-medium text-slate-600">
              This issue is closed and no longer accepts new citizen comments.
            </p>
          ) : (
            <form onSubmit={handleCommentSubmit} className="space-y-3 pt-2">
              <ErrorMessage title="Comment failed" message={commentError} />
              <div className="space-y-1.5">
                <label
                  htmlFor="new-comment"
                  className="block text-sm font-medium text-slate-700"
                >
                  Add a comment
                </label>
                <textarea
                  id="new-comment"
                  rows={3}
                  placeholder="Write your comment..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
                />
              </div>
              <Button type="submit" isLoading={isCommenting}>
                Post Comment
              </Button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
