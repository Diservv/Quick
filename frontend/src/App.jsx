import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './layouts/Layout';
import Dashboard from './pages/Dashboard';
import FlowBuilder from './pages/FlowBuilder';
import Sessions from './pages/Sessions';
import Login from './pages/Login';
import { AuthProvider, RequireAuth, RequireRole, useAuth } from './auth';
import { ThemeProvider } from './theme';
import LeadsPage from './pages/Leads';
import AdminPage from './pages/Admin';
import SalesDashboard from './pages/SalesDashboard';
import {
  AgentsPage,
  ExecutionsPage,
  ConversationsPage,
  MessagesPage,
  BroadcastPage,
  WebhooksPage,
  ApiPage,
  ProvidersPage,
  PluginsPage,
  FilesPage,
  AnalyticsPage,
  SettingsPage,
  EnvironmentPage,
  LogsPage
} from './pages/Modules';

const HomeRoute = () => {
  const auth = useAuth();
  return auth.user?.role === 'SALES' ? <SalesDashboard /> : <Dashboard />;
};

const ManagerRoute = ({ children }) => (
  <RequireRole roles={['ADMIN', 'MANAGER']}>{children}</RequireRole>
);

function App() {
  return (
    <ThemeProvider>
      <Router>
        <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={
            <RequireAuth>
              <Layout>
                <Routes>
                  <Route path="/" element={<HomeRoute />} />
                  <Route path="/leads" element={<LeadsPage />} />
                  <Route path="/admin" element={
                    <RequireRole roles={['ADMIN']}>
                      <AdminPage />
                    </RequireRole>
                  } />
                  <Route path="/flows" element={<ManagerRoute><FlowBuilder /></ManagerRoute>} />
                  <Route path="/sessions" element={<ManagerRoute><Sessions /></ManagerRoute>} />
                  <Route path="/agents" element={<ManagerRoute><AgentsPage /></ManagerRoute>} />
                  <Route path="/executions" element={<ManagerRoute><ExecutionsPage /></ManagerRoute>} />
                  <Route path="/conversations" element={<ConversationsPage />} />
                  <Route path="/messages" element={<MessagesPage />} />
                  <Route path="/broadcast" element={<BroadcastPage />} />
                  <Route path="/webhooks" element={<ManagerRoute><WebhooksPage /></ManagerRoute>} />
                  <Route path="/api" element={<ManagerRoute><ApiPage /></ManagerRoute>} />
                  <Route path="/ai-providers" element={<ManagerRoute><ProvidersPage /></ManagerRoute>} />
                  <Route path="/plugins" element={<ManagerRoute><PluginsPage /></ManagerRoute>} />
                  <Route path="/files" element={<ManagerRoute><FilesPage /></ManagerRoute>} />
                  <Route path="/analytics" element={<ManagerRoute><AnalyticsPage /></ManagerRoute>} />
                  <Route path="/settings" element={<ManagerRoute><SettingsPage /></ManagerRoute>} />
                  <Route path="/env" element={
                    <RequireRole roles={['ADMIN']}>
                      <EnvironmentPage />
                    </RequireRole>
                  } />
                  <Route path="/logs" element={<ManagerRoute><LogsPage /></ManagerRoute>} />
                  <Route path="*" element={<HomeRoute />} />
                </Routes>
              </Layout>
            </RequireAuth>
          } />
        </Routes>
        </AuthProvider>
      </Router>
    </ThemeProvider>
  );
}

export default App;
