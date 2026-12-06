import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // A link's page (its code and its loader) starts loading when the pointer or a finger lands on it,
    // so by the time the tap finishes the page is usually ready. Loaders read through React Query, which
    // decides what is fresh, hence the zero here.
    defaultPreload: "intent",
    defaultPreloadDelay: 60,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
