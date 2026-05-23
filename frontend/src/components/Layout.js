import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button } from '../components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger
} from '../components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '../components/ui/sheet';
import {
  LayoutDashboard, Receipt, Tag, Target, RefreshCw,
  FileText, Settings, LogOut, Wallet, Menu, Moon, Sun, User, ChevronRight,
  PanelLeftClose, PanelLeftOpen, Command
} from 'lucide-react';
import { cn } from '../lib/utils';
import { CommandPalette } from './CommandPalette';

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/transactions', label: 'Transactions', icon: Receipt },
  { path: '/categories', label: 'Categories', icon: Tag },
  { path: '/budgets', label: 'Budgets', icon: Target },
  { path: '/recurring', label: 'Recurring', icon: RefreshCw },
  { path: '/reports', label: 'Reports', icon: FileText },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('fintrack_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('fintrack_sidebar_collapsed', String(sidebarCollapsed));
    } catch {
      // Ignore storage errors.
    }
  }, [sidebarCollapsed]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const NavLink = ({ item, mobile = false }) => {
    const isActive = location.pathname === item.path;
    const isCollapsedDesktop = !mobile && sidebarCollapsed;
    return (
      <Link
        to={item.path}
        onClick={() => mobile && setMobileMenuOpen(false)}
        className={cn(
          "flex items-center gap-3 rounded-lg transition-colors",
          isCollapsedDesktop ? "justify-center px-3 py-3" : "px-4 py-3",
          isActive 
            ? "bg-primary text-primary-foreground" 
            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        )}
        data-testid={`nav-${item.path.slice(1)}`}
      >
        <item.icon className="w-5 h-5" />
        {!isCollapsedDesktop && <span className="font-medium">{item.label}</span>}
        {!isCollapsedDesktop && isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className={cn("hidden lg:fixed lg:inset-y-0 lg:flex lg:flex-col transition-all", sidebarCollapsed ? "lg:w-20" : "lg:w-64")}>
        <div className="flex flex-col flex-1 border-r border-border bg-card">
          {/* Logo */}
          <div className={cn("border-b border-border", sidebarCollapsed ? "px-3 py-4" : "px-6 py-6")}>
            <div className={cn("flex items-center", sidebarCollapsed ? "justify-center" : "gap-3")}>
              <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
                <Wallet className="w-6 h-6 text-primary-foreground" />
              </div>
              {!sidebarCollapsed && <h1 className="text-xl font-bold tracking-tight">FinTrack</h1>}
            </div>
            <div className={cn("mt-3", sidebarCollapsed ? "flex justify-center" : "flex justify-end")}>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                data-testid="sidebar-collapse-btn"
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => (
              <NavLink key={item.path} item={item} />
            ))}
          </nav>

          {/* User Section */}
          <div className="p-4 border-t border-border">
            <div className={cn("flex items-center", sidebarCollapsed ? "justify-center" : "justify-between")}>
              <div className={cn("flex items-center", sidebarCollapsed ? "justify-center" : "gap-3")}>
                <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center">
                  <User className="w-5 h-5 text-muted-foreground" />
                </div>
                {!sidebarCollapsed && (
                  <div className="text-sm">
                    <p className="font-medium truncate max-w-[120px]">{user?.name}</p>
                    <p className="text-xs text-muted-foreground truncate max-w-[120px]">{user?.email}</p>
                  </div>
                )}
              </div>
              {!sidebarCollapsed && (
                <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="logout-btn">
                  <LogOut className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-50 flex items-center justify-between px-4 py-3 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="flex items-center gap-3">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" data-testid="mobile-menu-btn">
                <Menu className="w-5 h-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <div className="flex flex-col h-full">
                <div className="flex items-center gap-3 px-6 py-6 border-b border-border">
                  <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
                    <Wallet className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <h1 className="text-xl font-bold tracking-tight">FinTrack</h1>
                </div>
                <nav className="flex-1 px-3 py-4 space-y-1">
                  {navItems.map((item) => (
                    <NavLink key={item.path} item={item} mobile />
                  ))}
                </nav>
                <div className="p-4 border-t border-border">
                  <Button variant="outline" className="w-full" onClick={handleLogout}>
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign Out
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <Wallet className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-bold">FinTrack</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setCommandOpen(true)} data-testid="command-palette-trigger-mobile">
            <Command className="w-5 h-5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleTheme} data-testid="theme-toggle-mobile">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" data-testid="user-menu-btn">
                <User className="w-5 h-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{user?.name}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/settings')}>
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="w-4 h-4 mr-2" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Desktop Top Bar */}
      <div className={cn("hidden lg:flex lg:sticky lg:top-0 lg:z-40 lg:h-16 lg:items-center lg:justify-end lg:px-8 lg:border-b lg:border-border lg:bg-background/95 lg:backdrop-blur lg:supports-[backdrop-filter]:bg-background/60 transition-all", sidebarCollapsed ? "lg:ml-20" : "lg:ml-64")}>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="hidden lg:flex items-center gap-2 text-muted-foreground text-sm px-3 h-9"
            onClick={() => setCommandOpen(true)}
            data-testid="command-palette-trigger"
          >
            <Command className="w-4 h-4" />
            <span>Search commands...</span>
            <kbd className="pointer-events-none ml-2 inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
              <span className="text-xs">⌘</span>K
            </kbd>
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleTheme} data-testid="theme-toggle-desktop">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </Button>
          {sidebarCollapsed && (
            <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="logout-btn-collapsed">
              <LogOut className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />

      {/* Main Content */}
      <main className={cn("min-h-[calc(100vh-4rem)] transition-all", sidebarCollapsed ? "lg:ml-20" : "lg:ml-64")}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </div>
      </main>
    </div>
  );
};
