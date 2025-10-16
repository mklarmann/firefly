import React, { useState, useEffect, useCallback } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { api } from '@/services/api';
import { toast } from 'sonner';
import { useDatabaseSelection } from '@/hooks/useDatabaseSelection';
import type { Database, Activity } from '@/types/api';

interface AddActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetDatabase: string;
  onActivityAdded: () => void;
}

export function AddActivityDialog({
  open,
  onOpenChange,
  targetDatabase,
  onActivityAdded
}: AddActivityDialogProps) {
  const [databases, setDatabases] = useState<Database[]>([]);
  const {
    selectedDatabase: sourceDatabase,
    setSelectedDatabase: setSourceDatabase,
  } = useDatabaseSelection();
  const [searchTerm, setSearchTerm] = useState('');
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');

  const fetchDatabases = useCallback(async () => {
    try {
      console.log('Fetching databases...');
      const data = await api.getDatabases();
      console.log('All databases:', data);
      // Filter out the target database as we don't want to copy from the same database
      const filteredDatabases = data.filter(db => db.name !== targetDatabase);
      console.log('Filtered databases (excluding target):', filteredDatabases);
      setDatabases(filteredDatabases);
    } catch (error) {
      console.error('Failed to fetch databases:', error);
      toast.error('Failed to load databases');
    }
  }, [targetDatabase]);

  const loadActivitiesFromDatabase = useCallback(async () => {
    if (!sourceDatabase) return;

    console.log('Loading activities from database:', sourceDatabase);
    setIsLoading(true);
    try {
      const result = await api.getActivities(sourceDatabase);
      console.log(`Loaded ${result.activities.length} activities from ${sourceDatabase}`);
      setActivities(result.activities);
    } catch (error) {
      console.error('Failed to load activities:', error);
      toast.error('Failed to load activities from database');
      setActivities([]);
    } finally {
      setIsLoading(false);
    }
  }, [sourceDatabase]);

  // Fetch databases when dialog opens
  useEffect(() => {
    if (open) {
      console.log('Dialog opened, target database:', targetDatabase);
      fetchDatabases();
    }
  }, [open, targetDatabase, fetchDatabases]);

  // Load activities when source database changes
  useEffect(() => {
    if (sourceDatabase) {
      console.log('Source database changed to:', sourceDatabase);
      loadActivitiesFromDatabase();
    } else {
      setActivities([]);
    }
  }, [sourceDatabase, loadActivitiesFromDatabase]);

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      console.log('Dialog closed, resetting form');
      setSourceDatabase('');
      setSearchTerm('');
      setActivities([]);
      setSelectedActivity(null);
      setNewCode('');
      setNewName('');
    }
  }, [open, setSourceDatabase]);

  const handleSearch = () => {
    if (!searchTerm.trim()) {
      // If search is empty, reload all activities
      loadActivitiesFromDatabase();
      return;
    }
    
    // Filter the already loaded activities
    setIsLoading(true);
    const searchLower = searchTerm.toLowerCase();

    // Get all activities again and filter
    api.getActivities(sourceDatabase)
      .then(result => {
        const filteredActivities = result.activities.filter(
          activity => 
            activity.name.toLowerCase().includes(searchLower) ||
            activity.code.toLowerCase().includes(searchLower)
        );
        setActivities(filteredActivities);
        
        if (filteredActivities.length === 0) {
          toast.info('No activities found matching your search');
        }
      })
      .catch(error => {
        console.error('Failed to search activities:', error);
        toast.error('Failed to search activities');
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  const handleActivitySelect = (activity: Activity) => {
    setSelectedActivity(activity);
    setNewCode(activity.code); // Default to the same code
    setNewName(activity.name); // Default to the same name
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedActivity) return;
    
    setIsSubmitting(true);
    try {
      const result = await api.copyActivity(
        sourceDatabase,
        selectedActivity.code,
        targetDatabase,
        newCode || undefined,
        newName || undefined
      );
      
      console.log('Activity copied successfully:', result);
      
      // Show success message and close dialog
      toast.success('Activity copied successfully');
      onOpenChange(false);
      
      // Wait a moment before triggering the reload
      setTimeout(() => {
        console.log('Calling onActivityAdded callback after successful copy');
        onActivityAdded();
      }, 300);
    } catch (error) {
      console.error('Failed to copy activity:', error);
      toast.error('Failed to copy activity. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add Activity to {targetDatabase}</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            {/* Source Database Selection */}
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="sourceDatabase" className="text-right">
                Source Database
              </Label>
              <div className="col-span-3">
                {databases.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    No other databases available. Please create or select a different database first.
                  </div>
                ) : (
                  <Select 
                    value={sourceDatabase} 
                    onValueChange={(value) => {
                      console.log('Source database selected:', value);
                      setSourceDatabase(value);
                    }}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={`Select from ${databases.length} database(s)`} />
                    </SelectTrigger>
                    <SelectContent>
                      {databases.map(db => (
                        <SelectItem key={db.name} value={db.name}>
                          {db.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
            
            {/* Activity Search */}
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="searchTerm" className="text-right">
                Search
              </Label>
              <div className="col-span-2">
                <Input
                  id="searchTerm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search for activities"
                  disabled={!sourceDatabase || isSubmitting}
                />
              </div>
              <Button 
                type="button" 
                onClick={handleSearch}
                disabled={!sourceDatabase || !searchTerm.trim() || isSubmitting}
                variant="secondary"
              >
                {isLoading ? 'Searching...' : 'Search'}
              </Button>
            </div>
            
            {/* Activity Results */}
            {activities.length > 0 && (
              <div className="grid grid-cols-4 items-start gap-4">
                <Label className="text-right mt-2">Results</Label>
                <div className="col-span-3 border rounded-md max-h-40 overflow-y-auto">
                  {activities.map((activity) => (
                    <div
                      key={activity.code}
                      className={`p-2 cursor-pointer hover:bg-accent ${
                        selectedActivity?.code === activity.code ? 'bg-primary/10' : ''
                      }`}
                      onClick={() => handleActivitySelect(activity)}
                    >
                      <div className="font-medium">{activity.name}</div>
                      <div className="text-sm text-muted-foreground">{activity.code}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Selected Activity Details */}
            {selectedActivity && (
              <>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="newCode" className="text-right">
                    New Code
                  </Label>
                  <div className="col-span-3">
                    <Input
                      id="newCode"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      placeholder="Enter new code (optional)"
                      disabled={isSubmitting}
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="newName" className="text-right">
                    New Name
                  </Label>
                  <div className="col-span-3">
                    <Input
                      id="newName"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Enter new name (optional)"
                      disabled={isSubmitting}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
          
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isSubmitting}>
                Cancel
              </Button>
            </DialogClose>
            <Button 
              type="submit" 
              disabled={!selectedActivity || isSubmitting}
            >
              {isSubmitting ? 'Adding...' : 'Add Activity'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}