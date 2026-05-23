import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
  CommandShortcut,
} from './ui/command';
import {
  LayoutDashboard, Receipt, Tag, Target, RefreshCw,
  FileText, Settings, LogOut, Moon, Sun, Plus,
} from 'lucide-react';

const navigationItems = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, shortcut: 'G D' },
  { label: 'Transactions', path: '/transactions', icon: Receipt, shortcut: 'G T' },
  { label: 'Categories', path: '/categories', icon: Tag, shortcut: 'G C' },
  { label: 'Budgets', path: '/budgets', icon: Target, shortcut: 'G B' },
  { label: 'Recurring', path: '/recurring', icon: RefreshCw, shortcut: 'G R' },
  { label: 'Reports', path: '/reports', icon: FileText, shortcut: 'G P' },
  { label: 'Settings', path: '/settings', icon: Settings, shortcut: 'G S' },
];

export function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const runCommand = useCallback((fn) => {
    onOpenChange(false);
    fn();
  }, [onOpenChange]);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Navigation">
          {navigationItems.map((item) => (
            <CommandItem
              key={item.path}
              value={item.label}
              onSelect={() => runCommand(() => navigate(item.path))}
            >
              <item.icon />
              {item.label}
              <CommandShortcut>{item.shortcut}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Actions">
          <CommandItem
            value="new transaction add transaction"
            onSelect={() => runCommand(() => navigate('/transactions'))}
          >
            <Plus />
            New Transaction
          </CommandItem>
          <CommandItem
            value={theme === 'dark' ? 'switch to light mode' : 'switch to dark mode'}
            onSelect={() => runCommand(toggleTheme)}
          >
            {theme === 'dark' ? <Sun /> : <Moon />}
            {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          </CommandItem>
          <CommandItem
            value="logout sign out"
            onSelect={() => runCommand(() => { logout(); navigate('/'); })}
          >
            <LogOut />
            Sign Out
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
