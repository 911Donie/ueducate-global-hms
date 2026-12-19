import { ImageResponse } from "next/og";
import { SITE } from "@/lib/constants";

export const alt = `${SITE.name} – ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center",
          padding: 80, background: "linear-gradient(160deg, #1f5f4f 0%, #12382f 100%)", color: "#fff",
        }}
      >
        <div style={{ fontSize: 34, color: "#b9d6cc", marginBottom: 20 }}>{SITE.tagline}</div>
        <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -2 }}>{SITE.name}</div>
        <div style={{ fontSize: 34, color: "#d7e9e2", marginTop: 24, maxWidth: 900 }}>
          Courses, assessments, quizzes, results, resources and calendar for hotel management students and faculty.
        </div>
      </div>
    ),
    size,
  );
}
