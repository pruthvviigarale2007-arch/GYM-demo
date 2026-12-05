import { useEffect, useState } from "react";
import {
  FACILITIES,
  GYM_TIMINGS,
  MEMBERSHIP_OFFERS,
  PROGRAMS,
  TRAINERS,
  WEEKLY_SCHEDULE,
  type FacilityItem,
  type GymTiming,
  type MembershipOffer,
  type ProgramItem,
  type ScheduleSession,
  type TrainerProfile,
} from "../data/clubData";

export interface PublicSiteData {
  plans: Array<
    MembershipOffer & {
      regularAmount?: number;
      offerAmount?: number;
      ptSessions?: number;
      durationDays?: number;
    }
  >;
  programs: Array<
    ProgramItem & {
      difficulty?: string;
      trainerName?: string;
      schedule?: string;
      availability?: string;
    }
  >;
  weeklySessions: ScheduleSession[];
  trainers: TrainerProfile[];
  facilities: FacilityItem[];
  gymTimings: GymTiming[];
}

const FALLBACK_SITE_DATA: PublicSiteData = {
  plans: MEMBERSHIP_OFFERS,
  programs: PROGRAMS,
  weeklySessions: WEEKLY_SCHEDULE,
  trainers: TRAINERS,
  facilities: FACILITIES,
  gymTimings: GYM_TIMINGS,
};

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function usePublicSiteData() {
  const [data, setData] = useState<PublicSiteData>(FALLBACK_SITE_DATA);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/public/site-data")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json && Array.isArray(json.plans)) {
          setData(json as PublicSiteData);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { data, loading };
}

export async function uploadImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });

  const res = await apiFetch<{ url: string }>("/api/admin/upload", {
    method: "POST",
    body: JSON.stringify({ filename: file.name, dataUrl }),
  });
  return res.url;
}
