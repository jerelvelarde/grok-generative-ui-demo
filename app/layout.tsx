import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Grok 4.6 × CopilotKit — Generative UI",
  description:
    "grok-4.6 searches X server-side, then renders the answer as live UI via CopilotKit frontend tools.",
};

/**
 * The six blur circles are the CopilotKit depth cue. They sit at zIndex 0
 * behind everything; every content surface carries zIndex 1.
 */
function BackgroundCircles() {
  const circles = [
    { width: 446, height: 446, left: 1040, top: 11, background: "rgba(255, 172, 77, 0.2)" },
    { width: 609, height: 609, left: 1339, top: 625, background: "#C9C9DA" },
    { width: 609, height: 609, left: 670, top: -365, background: "#C9C9DA" },
    { width: 609, height: 609, left: 508, top: 702, background: "#F3F3FC" },
    { width: 446, height: 446, left: 128, top: 331, background: "rgba(255, 243, 136, 0.3)" },
    { width: 446, height: 446, left: -205, top: 803, background: "rgba(255, 172, 77, 0.2)" },
  ];

  return (
    <>
      {circles.map((c, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            borderRadius: "50%",
            filter: "blur(103px)",
            zIndex: 0,
            ...c,
          }}
        />
      ))}
    </>
  );
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&family=Spline+Sans+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div
          className="paint-light"
          style={{
            position: "relative",
            overflow: "hidden",
            minHeight: "100vh",
            padding: 8,
          }}
        >
          <BackgroundCircles />
          {children}
        </div>
      </body>
    </html>
  );
}
