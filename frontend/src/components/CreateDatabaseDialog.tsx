import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/services/api';
import { toast } from 'sonner';

interface CreateDatabaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDatabaseCreated: () => void;
}

export function CreateDatabaseDialog({
  open,
  onOpenChange,
  onDatabaseCreated
}: CreateDatabaseDialogProps) {
  const [databaseName, setDatabaseName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nameError, setNameError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate database name
    if (!databaseName.trim()) {
      setNameError('Database name is required');
      return;
    }
    
    if (!/^[a-zA-Z0-9_-]+$/.test(databaseName)) {
      setNameError('Database name can only contain letters, numbers, underscores and hyphens');
      return;
    }
    
    setNameError('');
    setIsSubmitting(true);
    
    try {
      await api.createDatabase(databaseName);
      toast.success(`Database ${databaseName} created successfully`);
      setDatabaseName('');
      onOpenChange(false);
      onDatabaseCreated();
    } catch (error) {
      console.error('Failed to create database:', error);
      toast.error('Failed to create database. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create New Database</DialogTitle>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="databaseName" className="text-right">
                Name
              </Label>
              <div className="col-span-3">
                <Input
                  id="databaseName"
                  value={databaseName}
                  onChange={(e) => setDatabaseName(e.target.value)}
                  placeholder="Enter database name"
                  className={nameError ? 'border-red-500' : ''}
                  autoFocus
                  disabled={isSubmitting}
                />
                {nameError && (
                  <span className="text-xs text-red-500">{nameError}</span>
                )}
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isSubmitting}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Database'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}