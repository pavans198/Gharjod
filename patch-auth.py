from pathlib import Path
import re

p = Path("src/main.jsx")
s = p.read_text(encoding="utf-8")

backup = Path("src/main-auth-backup.jsx")
backup.write_text(s, encoding="utf-8")

def replace_once(old, new, label):
    global s
    if old not in s:
        raise SystemExit(f"PATCH STOPPED: Could not find {label}. Original file remains unchanged.")
    s = s.replace(old, new, 1)

replace_once(
    "import './style.css';",
    "import './style.css';\nimport AuthModal from './AuthModal.jsx';",
    "CSS import"
)

replace_once(
    "  const [menu, setMenu] = useState(false);",
    """  const [menu, setMenu] = useState(false);
  const [authMode, setAuthMode] = useState(null);
  const [authUser, setAuthUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('estatehub_user') || 'null');
    } catch {
      return null;
    }
  });""",
    "menu state"
)

replace_once(
    """          <button
            className="sellBtn"
            onClick={() => setModal('add')}
          >
            <Plus size={17}/> List property
          </button>""",
    """          {authUser ? (
            <button className="savedBtn" onClick={() => {
              localStorage.removeItem('estatehub_token');
              localStorage.removeItem('estatehub_user');
              setAuthUser(null);
            }}>
              Logout ({authUser.name})
            </button>
          ) : (
            <>
              <button className="savedBtn" onClick={() => setAuthMode('login')}>
                Login
              </button>
              <button className="savedBtn" onClick={() => setAuthMode('register')}>
                Register
              </button>
            </>
          )}

          <button
            className="sellBtn"
            onClick={() => authUser ? setModal('add') : setAuthMode('login')}
          >
            <Plus size={17}/> List property
          </button>""",
    "navigation buttons"
)

replace_once(
    """          <button onClick={() => setModal('add')}>
            List property
          </button>""",
    """          <button onClick={() => {
            setMenu(false);
            authUser ? setModal('add') : setAuthMode('login');
          }}>
            List property
          </button>""",
    "mobile menu listing button"
)

replace_once(
    """            <button
              className="sellBtn light"
              onClick={() => setModal('add')}
            >""",
    """            <button
              className="sellBtn light"
              onClick={() => authUser ? setModal('add') : setAuthMode('login')}
            >""",
    "CTA listing button"
)

replace_once(
    """      {/* PROPERTY DETAIL MODAL */}""",
    """      {authMode && (
        <AuthModal
          mode={authMode}
          onClose={() => setAuthMode(null)}
          onSuccess={user => {
            setAuthUser(user);
            setAuthMode(null);
          }}
        />
      )}

      {/* PROPERTY DETAIL MODAL */}""",
    "auth modal rendering"
)

p.write_text(s, encoding="utf-8")
print("PATCH SUCCESS: Login/Register integrated into main.jsx")
print("Backup created: src/main-auth-backup.jsx")
