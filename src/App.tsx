import React from 'react';
import { StoreProvider, ToastProvider, useStore } from './app/store';
import { ConfirmProvider } from './app/ui';
import { EditorProvider } from './app/forms';
import { useLocation } from './app/router';
import Layout from './app/Layout';
import Welcome from './app/views/Welcome';
import Home from './app/views/Home';
import Dates from './app/views/Dates';
import Todos from './app/views/Todos';
import Lawyer from './app/views/Lawyer';
import Documents from './app/views/Documents';
import Costs from './app/views/Costs';
import Journal from './app/views/Journal';
import Contacts from './app/views/Contacts';
import Guide from './app/views/Guide';
import Settings from './app/views/Settings';
import Steady from './app/views/Steady';
import Privacy from './app/views/Privacy';
import ErrorBoundary from './app/ErrorBoundary';
import { AccessProvider, useAccess } from './app/access';
import Paywall, { Confirming, PurchaseSuccess } from './app/views/Paywall';
import { EnrollmentSuccess } from './app/components/MindMasteryOffer';

const VIEWS = {
  home: Home,
  steady: Steady,
  privacy: Privacy,
  dates: Dates,
  todos: Todos,
  lawyer: Lawyer,
  documents: Documents,
  costs: Costs,
  journal: Journal,
  contacts: Contacts,
  guide: Guide,
  settings: Settings,
} as const;

function Gate() {
  const { status, justPurchased, justEnrolled } = useAccess();
  if (status === 'confirming') return <Confirming />;
  if (status === 'locked') return <Paywall />;
  if (justEnrolled) return <EnrollmentSuccess />;
  if (justPurchased) return <PurchaseSuccess />;
  return <Shell />;
}

function Shell() {
  const { data, activeCase } = useStore();
  const { route } = useLocation();
  if (!data.cases.length || !activeCase) return <Welcome />;
  const View = VIEWS[route];
  return (
    <Layout>
      <ErrorBoundary key={route}>
        <View />
      </ErrorBoundary>
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <ToastProvider>
          <ConfirmProvider>
            <EditorProvider>
              <AccessProvider>
                <Gate />
              </AccessProvider>
            </EditorProvider>
          </ConfirmProvider>
        </ToastProvider>
      </StoreProvider>
    </ErrorBoundary>
  );
}
