import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";

// Înconjoară rutele private; trimite la /login și reține pagina cerută.
// roluri = cine are voie (implicit: oricine are sesiune, inclusiv vizitatorul).
// Interfața doar ascunde paginile; securitatea reală e pe server (requireAuth / requireRol).
export default function ProtectedRoute({ roluri }) {
  const { user, verificare } = useAuth();
  const location = useLocation();

  if (verificare) return <p className="info">Se verifică sesiunea...</p>;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roluri && !roluri.includes(user.rol)) {
    return (
      <section className="panel" data-testid="forbidden">
        <h2>Acces interzis</h2>
        <p>
          {user.rol === "vizitator"
            ? "Pagina aceasta este doar pentru utilizatorii cu cont."
            : "Nu ai drepturi pentru această pagină."}
        </p>
        <Link to={user.rol === "vizitator" ? "/register" : "/"}>
          {user.rol === "vizitator" ? "Creează un cont" : "Înapoi la plăți"}
        </Link>
      </section>
    );
  }

  return <Outlet />;
}
