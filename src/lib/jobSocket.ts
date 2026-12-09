import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./apiClient";
import { getJobClientSessionId } from "./jobsApi";
import type { GenerationJobDto } from "../types/jobs";

export interface JobSocketSubscription {
  unsubscribe: () => void;
}

/**
 * Connects cleanly to the backend Socket.IO server with HttpOnly cookie + guest session auth
 * and subscribes to `job:status` events for the active project `sceneId`.
 */
export function subscribeToProjectJobs(options: {
  sceneId: string;
  authUserId?: string | null;
  onJobUpdate: (job: GenerationJobDto) => void;
  onConnectionChange?: (connected: boolean) => void;
}): JobSocketSubscription {
  const socket: Socket = io(API_BASE_URL, {
    withCredentials: true,
    transports: ["websocket", "polling"],
    auth: {
      clientSessionId: getJobClientSessionId(),
      sceneId: options.sceneId
    }
  });

  const handleConnect = () => {
    options.onConnectionChange?.(true);
    socket.emit("subscribe:project", options.sceneId);
  };

  const handleDisconnect = () => {
    options.onConnectionChange?.(false);
  };

  const handleJobStatus = (payload: { job?: GenerationJobDto }) => {
    if (payload?.job && payload.job.sceneId === options.sceneId) {
      options.onJobUpdate(payload.job);
    }
  };

  socket.on("connect", handleConnect);
  socket.on("disconnect", handleDisconnect);
  socket.on("connect_error", handleDisconnect);
  socket.on("job:status", handleJobStatus);

  return {
    unsubscribe: () => {
      socket.emit("unsubscribe:project", options.sceneId);
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleDisconnect);
      socket.off("job:status", handleJobStatus);
      socket.disconnect();
    }
  };
}
