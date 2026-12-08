import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./auth/ProtectedRoute.jsx";
import PlatiPage from "./pages/PlatiPage.jsx";
import PlataDetaliuPage from "./pages/PlataDetaliuPage.jsx";
import CheltuieliLunarePage from "./pages/CheltuieliLunarePage.jsx";
import DesprePage from "./pages/DesprePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ContPage from "./pages/ContPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Publice */}
        <Route path="/despre" element={<DesprePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Private: utilizatori autentificați și vizitatori (vizitatorul doar în sandbox) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<PlatiPage />} />
          <Route path="/plati/:id" element={<PlataDetaliuPage />} />
          <Route path="/pe-luna" element={<CheltuieliLunarePage />} />
        </Route>

        {/* Doar cu cont */}
        <Route element={<ProtectedRoute roluri={["admin", "utilizator"]} />}>
          <Route path="/cont" element={<ContPage />} />
        </Route>

        {/* Doar admin */}
        <Route element={<ProtectedRoute roluri={["admin"]} />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
