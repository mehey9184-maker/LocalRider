import React, { Suspense, lazy, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";

// Keep a failed import local to the feature. A retry needs a fresh lazy wrapper.
export function deferred<P extends object>(label: string, load: () => Promise<React.ComponentType<P>>) {
  const create = () => lazy(async () => ({ default: await load() }));
  const initial = create();
  return function Deferred(props: P) {
    const [Feature, setFeature] = useState(() => initial);
    const Component = Feature as React.ComponentType<P>;
    return (
      <ErrorBoundary
        onReset={() => setFeature(create)}
        fallbackRender={({ resetErrorBoundary }) => (
          <button type="button" className="relative z-10 p-3 text-sm text-amber-400 bg-zinc-950 rounded-xl"
            onClick={() => resetErrorBoundary()}>
            {label} unavailable. Retry
          </button>
        )}
      >
        <Suspense fallback={<span role="status" className="p-3 text-sm">Loading {label}…</span>}>
          <Component {...props} />
        </Suspense>
      </ErrorBoundary>
    );
  };
}
