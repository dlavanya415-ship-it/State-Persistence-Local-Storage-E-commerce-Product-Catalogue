import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import App from '../App';
import {ErrorBoundary} from '../components/ErrorBoundary';
import {
  DURABLE_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  type SafeStorageLike,
} from '../storage/persistence';

function createMemStorage(): SafeStorageLike & {store: Map<string, string>} {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, val) => {
      store.set(key, val);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

afterEach(() => {
  cleanup();
});

describe('Storefront App integration & ErrorBoundary', () => {
  it('renders bounded catalogue, persists bookmarks to localStorage and search draft to sessionStorage', () => {
    const local = createMemStorage();
    const session = createMemStorage();

    render(
      <App
        envOverride={{
          VITE_APP_NAME: 'Test Atelier',
          VITE_RECORD_COUNT: '120',
          VITE_PAGE_SIZE: '12',
          VITE_MAX_BOOKMARKS: '5',
        }}
        localStorageOverride={local}
        sessionStorageOverride={session}
      />
    );

    expect(screen.getByText('Test Atelier')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(
      /Search 20,000 SKUs, materials, finishes/i
    );
    fireEvent.change(searchInput, {target: {value: 'Lamp'}});
    expect(session.getItem(SESSION_STORAGE_KEY)).toContain('Lamp');

    // Toggle bookmark on first visible card
    const saveButtons = screen.getAllByRole('button', {name: /Save .* to shortlist/i});
    fireEvent.click(saveButtons[0]);

    // Attempt HTML injection in search input
    fireEvent.change(searchInput, {target: {value: 'Lamp<script>'}});
    expect(screen.getByRole('alert')).toHaveTextContent(
      /Angle brackets \(< and >\) are not permitted/i
    );

    const persistedDurable = local.getItem(DURABLE_STORAGE_KEY);
    expect(persistedDurable).toContain('PRD-');
    expect(screen.getByText('Saved (1)')).toBeInTheDocument();
  });

  it('catches rendering errors in ErrorBoundary without leaking stack internals', () => {
    function BrokenChild(): never {
      throw new Error('SENSITIVE_INTERNAL_TRACE_XYZ');
    }

    // Suppress React console error noise during expected boundary test
    const originalError = console.error;
    console.error = () => {};
    try {
      render(
        <ErrorBoundary>
          <BrokenChild />
        </ErrorBoundary>
      );
      expect(screen.getByText('Display interrupted')).toBeInTheDocument();
      expect(screen.queryByText(/SENSITIVE_INTERNAL_TRACE_XYZ/)).toBeNull();
    } finally {
      console.error = originalError;
    }
  });
});
