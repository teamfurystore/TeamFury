"use client";

import { useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { BadgeCheck, LockKeyhole, PartyPopper, Star } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { submitReview, resetSubmit, fetchPublicReviews } from "@/features/reviews/reviewsSlice";

export default function WriteReviewForm() {
  const dispatch = useAppDispatch();
  const { isSignedIn, isLoaded, user } = useUser();
  const { submitLoading, submitError, submitSuccess } = useAppSelector((s) => s.reviews);

  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [ratingError, setRatingError] = useState(false);
  const [rank, setRank] = useState("");
  const [review, setReview] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0) {
      setRatingError(true);
      return;
    }
    setRatingError(false);
    const res = await dispatch(submitReview({ rating, rank, review }));
    if (submitReview.fulfilled.match(res)) {
      dispatch(fetchPublicReviews());
    }
  }

  function handleReset() {
    dispatch(resetSubmit());
    setRating(0);
    setRatingError(false);
    setRank("");
    setReview("");
  }

  if (!isLoaded) {
    return (
      <div className="bg-white/5 border border-white/10 rounded-2xl p-8 animate-pulse h-64" />
    );
  }

  if (!isSignedIn) {
    return (
      <div className="bg-white/5 border border-white/10 rounded-2xl p-8 sm:p-10 flex flex-col items-center text-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-red-600/15 border border-red-500/30 flex items-center justify-center">
          <LockKeyhole size={22} className="text-red-400" />
        </div>
        <div>
          <h3 className="text-xl font-extrabold text-white">Sign In to Write a Review</h3>
          <p className="text-white/50 text-sm mt-1.5 max-w-md">
            Only signed-in Team Fury members can leave a verified review. Sign in with your account to share your experience.
          </p>
        </div>
        <Link
          href="/login?redirect_url=/review"
          className="mt-1 inline-flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold px-7 py-3 rounded-full transition-all hover:scale-105 active:scale-95 text-sm"
        >
          Sign In to Review &rarr;
        </Link>
      </div>
    );
  }

  if (submitSuccess) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 bg-green-600/10 border border-green-500/30 rounded-2xl p-10 text-center">
        <PartyPopper size={48} className="text-yellow-400" aria-label="Review submitted" />
        <h3 className="text-xl font-extrabold">Thank You!</h3>
        <p className="text-white/60 text-sm leading-relaxed">
          Your verified review has been published.
        </p>
        <button
          onClick={handleReset}
          className="text-sm text-red-400 hover:text-red-300 transition-colors mt-1 cursor-pointer"
        >
          Write another review
        </button>
      </div>
    );
  }

  const displayName =
    user?.fullName ||
    user?.username ||
    user?.firstName ||
    user?.primaryEmailAddress?.emailAddress?.split("@")[0] ||
    "Player";

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-extrabold">Share Your Experience</h3>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/75">
          {user?.imageUrl && (
            <img
              src={user.imageUrl}
              alt={displayName}
              className="w-4 h-4 rounded-full object-cover"
            />
          )}
          <span className="font-semibold text-white">{displayName}</span>
          <BadgeCheck size={13} className="text-blue-400" />
        </div>
      </div>

      <div>
        <p className="text-xs text-white/40 mb-2">
          Your Rating <span className="text-red-500">*</span>
        </p>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setRating(s);
                setRatingError(false);
              }}
              onMouseEnter={() => setHover(s)}
              onMouseLeave={() => setHover(0)}
              aria-label={`Rate ${s} star${s === 1 ? "" : "s"}`}
              aria-pressed={rating === s}
              className="transition-transform hover:scale-110 cursor-pointer"
            >
              <Star
                size={24}
                aria-hidden="true"
                className={
                  s <= (hover || rating)
                    ? "fill-yellow-400 text-yellow-400"
                    : "text-white/20"
                }
              />
            </button>
          ))}
        </div>
        {ratingError && (
          <p className="text-xs text-red-400 mt-1">Please select a rating.</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-white/40">Your Rank (optional)</label>
        <input
          name="rank"
          value={rank}
          onChange={(e) => setRank(e.target.value)}
          placeholder="e.g. Diamond, Ascendant, Immortal"
          className={inp}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-white/40">
          Your Review <span className="text-red-500">*</span>
        </label>
        <textarea
          name="review"
          required
          rows={4}
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="Tell others about your experience with TEAM FURY..."
          className={`${inp} resize-none`}
        />
      </div>

      {submitError && (
        <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5">
          {submitError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitLoading}
        className="bg-red-600 hover:bg-red-500 disabled:opacity-60 disabled:cursor-not-allowed active:scale-95 text-white font-bold py-3 rounded-full transition-all text-sm cursor-pointer"
      >
        {submitLoading ? "Submitting…" : "Submit Verified Review"}
      </button>
    </form>
  );
}

const inp =
  "bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-red-500/60 transition-colors";
