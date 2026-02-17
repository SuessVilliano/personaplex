import { useCallback, useRef, useState } from "react";

export type ScreenCaptureStatus = "idle" | "capturing" | "error";

export const useScreenCapture = () => {
  const [status, setStatus] = useState<ScreenCaptureStatus>("idle");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const captureScreen = useCallback(async () => {
    try {
      setStatus("capturing");
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "monitor" } as MediaTrackConstraints,
        audio: false,
      });
      streamRef.current = stream;

      const track = stream.getVideoTracks()[0];

      // Use video element + canvas to grab a frame (works across all browsers)
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();

      // Wait one frame for the video to render
      await new Promise((resolve) => requestAnimationFrame(resolve));

      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const dataUrl = canvas.toDataURL("image/png");
        setScreenshot(dataUrl);
      }

      // Clean up
      video.pause();
      video.srcObject = null;
      track.stop();
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setStatus("idle");
      return true;
    } catch (err) {
      console.error("Screen capture failed:", err);
      setStatus("error");
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      // Reset to idle after a brief error state
      setTimeout(() => setStatus("idle"), 1000);
      return false;
    }
  }, []);

  const clearScreenshot = useCallback(() => {
    setScreenshot(null);
  }, []);

  return {
    status,
    screenshot,
    captureScreen,
    clearScreenshot,
  };
};
