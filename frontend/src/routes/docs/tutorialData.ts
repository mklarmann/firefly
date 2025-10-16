/**
 * Tutorial Data
 *
 * Comprehensive tutorial content for the Documentation page
 */

import {
  Database,
  Search,
  FileText,
  TrendingUp,
  Settings,
  GitBranch,
  Rocket,
  Download,
} from 'lucide-react'

export interface TutorialStep {
  title: string
  description: string
  action?: string
}

export interface Tutorial {
  id: string
  title: string
  desc: string
  icon: typeof Database
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  duration: string
  steps: TutorialStep[]
  tips: string[]
  pitfalls: string[]
}

export const tutorials: Tutorial[] = [
  {
    id: 'browse-first-project',
    title: 'Browse Your First Project',
    desc: 'Explore projects, databases, and activities',
    icon: Database,
    difficulty: 'Beginner',
    duration: '5 minutes',
    steps: [
      {
        title: 'Open Brightway Firefly',
        description: 'Navigate to http://localhost:5174 in your web browser.',
        action: 'Open your browser and visit the application URL',
      },
      {
        title: 'View the Projects List',
        description:
          'On the main dashboard, you\'ll see a list of available projects. The Projects page shows all Brightway projects with their database counts.',
        action: 'Look at the left sidebar - the "Projects" link should be active',
      },
      {
        title: 'Select a Project',
        description:
          'Click on any project card to see its databases. If you followed the setup guide, you should see a "test_project" with sample data.',
        action: 'Click the "Switch to Project" button on the test_project card',
      },
      {
        title: 'Browse Databases',
        description:
          'After switching projects, navigate to the Databases page via the sidebar. You\'ll see all databases in the current project.',
        action: 'Click "Databases" in the left sidebar',
      },
      {
        title: 'Open a Database',
        description:
          'Click on any database card to view its activities. The database will open showing a paginated list of all activities.',
        action: 'Click "View Activities" on any database card',
      },
      {
        title: 'Explore Activities',
        description:
          'You\'ll now see a table with activities from the database. Each row shows the activity name, location, unit, and reference product. Use the pagination controls at the bottom to navigate through pages.',
        action: 'Scroll through the activities table and try the Next/Previous buttons',
      },
    ],
    tips: [
      'The current project name is always visible in the header',
      'Database cards show the number of activities they contain',
      'Activities are paginated (50 per page) for better performance',
      'You can always return to the Projects page to switch to a different project',
    ],
    pitfalls: [
      'If you don\'t see any projects, you may need to create test data (see Getting Started)',
      'Some databases may be empty - look for databases with activity counts > 0',
      'Project switching reloads the page to ensure clean state',
    ],
  },
  {
    id: 'search-activities',
    title: 'Search for Activities',
    desc: 'Use fuzzy search to find activities quickly',
    icon: Search,
    difficulty: 'Beginner',
    duration: '3 minutes',
    steps: [
      {
        title: 'Navigate to a Database',
        description:
          'First, open any database with activities (follow Tutorial 1 if needed).',
        action: 'Go to Databases → Select a database → View Activities',
      },
      {
        title: 'Locate the Search Box',
        description:
          'At the top of the activities table, you\'ll find a search input with a magnifying glass icon.',
        action: 'Look for the "Search activities..." input field',
      },
      {
        title: 'Try a Basic Search',
        description:
          'Type a keyword like "electricity" or "transport" to filter activities. Results update instantly as you type.',
        action: 'Type "electricity" in the search box',
      },
      {
        title: 'Test Fuzzy Matching',
        description:
          'The search is typo-tolerant! Try typing "electrcity" (missing "i") - it will still find "electricity" activities. This uses Fuse.js fuzzy matching.',
        action: 'Type "electrcity" and watch it still find electricity activities',
      },
      {
        title: 'Search by Code',
        description:
          'You can also search by activity codes. Try entering a partial code to find matching activities.',
        action: 'Try searching for a code fragment you see in the table',
      },
      {
        title: 'Clear the Search',
        description:
          'Click the X button in the search box or delete all text to see all activities again.',
        action: 'Clear the search field to reset the view',
      },
    ],
    tips: [
      'Search matches both activity names and codes',
      'Fuzzy search tolerates typos and partial matches',
      'Search is case-insensitive',
      'Results update in real-time as you type',
      'Pagination adjusts based on search results',
    ],
    pitfalls: [
      'Very specific searches might return no results - try broader terms',
      'Special characters might need to be escaped in some cases',
      'Search looks at the current page data (client-side filtering)',
    ],
  },
  {
    id: 'view-activity-details',
    title: 'View Activity Details',
    desc: 'Explore exchanges and metadata',
    icon: FileText,
    difficulty: 'Beginner',
    duration: '5 minutes',
    steps: [
      {
        title: 'Open Activities Table',
        description:
          'Navigate to any database and view its activities (see Tutorial 1).',
        action: 'Go to Databases → Select a database → View Activities',
      },
      {
        title: 'Click on an Activity',
        description:
          'Click on any row in the activities table. A side panel will slide in from the right showing detailed information.',
        action: 'Click any activity row in the table',
      },
      {
        title: 'Review Activity Metadata',
        description:
          'The top section shows activity metadata including name, database, code, location, unit, and reference product. This identifies the activity uniquely.',
        action: 'Read the metadata section at the top of the side panel',
      },
      {
        title: 'Explore Production Exchanges',
        description:
          'Production exchanges (green badges) show what the activity produces. Most activities have one production exchange representing their main output.',
        action: 'Look at the green-badged exchanges in the exchanges list',
      },
      {
        title: 'Check Technosphere Inputs',
        description:
          'Technosphere exchanges (blue badges) represent products and services consumed by the activity. These link to other activities in the database.',
        action: 'Scroll to see blue-badged technosphere inputs',
      },
      {
        title: 'Review Biosphere Flows',
        description:
          'Biosphere exchanges (purple badges) represent environmental inputs/outputs like emissions and resource use. These connect to the biosphere database.',
        action: 'Find purple-badged biosphere exchanges',
      },
      {
        title: 'Check Exchange Amounts',
        description:
          'Each exchange shows an amount and unit. These define the inventory of the activity - how much of each input/output per unit of the activity.',
        action: 'Note the amounts and units for different exchanges',
      },
      {
        title: 'Close the Panel',
        description:
          'Click the X button in the top right or click outside the panel to close it.',
        action: 'Close the activity detail panel',
      },
    ],
    tips: [
      'Production exchanges (green) show what an activity makes',
      'Technosphere exchanges (blue) are links to other activities',
      'Biosphere exchanges (purple) are environmental flows',
      'Amounts are always per unit of the activity (defined in metadata)',
      'The panel scrolls if there are many exchanges',
    ],
    pitfalls: [
      'Some activities may have zero exchanges (database quality issue)',
      'Very large activities may take a moment to load all exchanges',
      'Exchange types are determined by the database structure',
    ],
  },
  {
    id: 'calculate-impacts',
    title: 'Calculate Environmental Impacts',
    desc: 'Perform LCA with LCIA methods',
    icon: TrendingUp,
    difficulty: 'Intermediate',
    duration: '8 minutes',
    steps: [
      {
        title: 'Navigate to Calculations',
        description:
          'Click on "Calculations" in the left sidebar to open the LCA calculations page.',
        action: 'Click "Calculations" in the sidebar menu',
      },
      {
        title: 'Select an LCIA Method',
        description:
          'Click the "Select LCIA Method" dropdown. You\'ll see all available impact assessment methods organized by category (e.g., IPCC, ReCiPe, TRACI).',
        action: 'Open the LCIA method dropdown',
      },
      {
        title: 'Choose an Impact Category',
        description:
          'Select a method like "IPCC 2013 - climate change - GWP 100a" for carbon footprint analysis. Methods are grouped hierarchically.',
        action: 'Select an impact category from the dropdown',
      },
      {
        title: 'Set the Functional Unit',
        description:
          'Click "Select Activity" to choose the activity to assess. This is your functional unit - the basis for your LCA calculation.',
        action: 'Click the "Select Activity" button',
      },
      {
        title: 'Search for an Activity',
        description:
          'In the activity selector dialog, use the search box to find an activity. You can search across all databases in the project.',
        action: 'Type keywords to search for an activity (e.g., "electricity")',
      },
      {
        title: 'Select an Activity',
        description:
          'Click on an activity from the search results. It will be set as your functional unit.',
        action: 'Click "Select" on an activity in the search results',
      },
      {
        title: 'Set the Amount',
        description:
          'Enter the amount of the functional unit you want to assess. The default is 1.0. The unit is shown next to the amount field.',
        action: 'Enter an amount (e.g., 1 or 1000)',
      },
      {
        title: 'Calculate Impacts',
        description:
          'Click the "Calculate" button. The application will perform the LCA calculation using Brightway2\'s bw2calc engine.',
        action: 'Click the "Calculate" button and wait for results',
      },
      {
        title: 'Review Total Impact',
        description:
          'The results show the total impact score with the method\'s unit (e.g., kg CO2-eq). This is the characterized impact of your functional unit.',
        action: 'Note the total impact score at the top of results',
      },
      {
        title: 'Analyze Top Contributors',
        description:
          'Below the total, you\'ll see the top 10 contributing activities ranked by impact. This shows which processes contribute most to the total.',
        action: 'Review the contribution analysis table',
      },
      {
        title: 'Check Contribution Percentages',
        description:
          'Each contributor shows its absolute impact and percentage of the total. Use this to identify hotspots in your supply chain.',
        action: 'Look at the percentage contributions',
      },
    ],
    tips: [
      'Start with familiar methods like IPCC climate change for carbon footprints',
      'Amount can be any positive number - adjust to your needs',
      'Contribution analysis helps identify improvement opportunities',
      'Different methods have different units (kg CO2-eq, MJ, CTUh, etc.)',
      'Results are instant for most activities (< 1 second)',
    ],
    pitfalls: [
      'Some methods may not be applicable to all activities',
      'Very large supply chains may take a few seconds to calculate',
      'Missing characterization factors show as 0 or NaN',
      'Unit conversions are not automatic - ensure consistency',
    ],
  },
  {
    id: 'add-exchanges',
    title: 'Add Exchanges to Activities',
    desc: 'Edit activity inventories',
    icon: Settings,
    difficulty: 'Intermediate',
    duration: '10 minutes',
    steps: [
      {
        title: 'Open an Activity',
        description:
          'Navigate to an activity detail panel (see Tutorial 3). You\'ll need edit permissions.',
        action: 'Click on any activity in the activities table',
      },
      {
        title: 'Enable Edit Mode',
        description:
          'In the activity detail panel, look for the "Edit Mode" toggle in the top right. Click it to enable editing.',
        action: 'Toggle "Edit Mode" to ON',
      },
      {
        title: 'Click Add Exchange',
        description:
          'An "Add Exchange" button will appear. Click it to open the exchange addition dialog.',
        action: 'Click the "+ Add Exchange" button',
      },
      {
        title: 'Search for an Input',
        description:
          'In the dialog, use the search box to find an activity to add as an input. Search works across all databases in the project.',
        action: 'Type keywords to find an input (e.g., "steel" or "transport")',
      },
      {
        title: 'Select Exchange Type',
        description:
          'Choose the type of exchange: Technosphere (product/service input) or Biosphere (environmental flow). Most inputs are technosphere.',
        action: 'Select "technosphere" from the type dropdown',
      },
      {
        title: 'Pick an Activity',
        description:
          'From the search results, click on the activity you want to add as an input. It will be added to the selection.',
        action: 'Click "Select" on an activity in the results',
      },
      {
        title: 'Enter the Amount',
        description:
          'Specify how much of the input is consumed per unit of your activity. Enter a number with units matching the input activity.',
        action: 'Enter an amount (e.g., 2.5)',
      },
      {
        title: 'Add the Exchange',
        description:
          'Click "Add Exchange" to save. The exchange will be added to the activity and persisted in the Brightway database.',
        action: 'Click "Add Exchange" to confirm',
      },
      {
        title: 'Verify Addition',
        description:
          'The new exchange should appear in the activity\'s exchange list with the correct type badge and amount.',
        action: 'Scroll to find your newly added exchange in the list',
      },
      {
        title: 'Disable Edit Mode',
        description:
          'When finished editing, toggle Edit Mode OFF to prevent accidental changes.',
        action: 'Toggle "Edit Mode" to OFF',
      },
    ],
    tips: [
      'Edit Mode prevents accidental modifications - always toggle it ON/OFF consciously',
      'Search supports fuzzy matching for finding inputs',
      'Added exchanges are immediately saved to the database',
      'You can add exchanges from any database in the project',
      'Double-check amounts and units before adding',
    ],
    pitfalls: [
      'Adding incorrect exchanges can break LCA calculations',
      'Unit mismatches cause incorrect results - verify units carefully',
      'Some activities may be read-only (depends on database)',
      'Duplicate exchanges are allowed but usually unintended',
      'Changes are permanent - there\'s no undo (yet)',
    ],
  },
  {
    id: 'delete-exchanges',
    title: 'Delete Exchanges',
    desc: 'Remove unwanted flows safely',
    icon: Settings,
    difficulty: 'Intermediate',
    duration: '5 minutes',
    steps: [
      {
        title: 'Open Activity and Enable Edit Mode',
        description:
          'Navigate to an activity detail panel and toggle Edit Mode ON (see Tutorial 5 steps 1-2).',
        action: 'Open activity → Toggle "Edit Mode" ON',
      },
      {
        title: 'Identify Exchange to Delete',
        description:
          'Scroll through the exchanges list to find the one you want to remove. Note its input activity and amount.',
        action: 'Find the exchange you want to delete',
      },
      {
        title: 'Click the Delete Button',
        description:
          'Each exchange now has a red trash icon button. Click it on the exchange you want to remove.',
        action: 'Click the trash icon next to the exchange',
      },
      {
        title: 'Confirm Deletion',
        description:
          'A confirmation dialog will appear asking if you\'re sure. This prevents accidental deletions. Review the exchange details.',
        action: 'Read the confirmation message carefully',
      },
      {
        title: 'Proceed with Deletion',
        description:
          'If you\'re certain, click "Delete" in the confirmation dialog. The exchange will be removed from the database immediately.',
        action: 'Click "Delete" to confirm',
      },
      {
        title: 'Verify Removal',
        description:
          'The exchange should disappear from the list. Changes are saved automatically to Brightway.',
        action: 'Verify the exchange is no longer in the list',
      },
      {
        title: 'Disable Edit Mode',
        description:
          'Toggle Edit Mode OFF when finished to prevent accidental changes.',
        action: 'Toggle "Edit Mode" to OFF',
      },
    ],
    tips: [
      'Always confirm you\'re deleting the correct exchange - check the input activity name',
      'Deletion is immediate and cannot be undone (yet)',
      'Removing production exchanges may break the activity',
      'Use this to clean up incorrect or obsolete inputs',
      'Edit Mode must be ON to see delete buttons',
    ],
    pitfalls: [
      'Deleting production exchanges can make activities unusable',
      'Removing key inputs changes LCA results significantly',
      'No undo function - be careful!',
      'Some exchanges may be required by the activity logic',
      'Changes affect all future LCA calculations using this activity',
    ],
  },
  {
    id: 'switch-projects',
    title: 'Switch Between Projects',
    desc: 'Work with multiple projects',
    icon: GitBranch,
    difficulty: 'Beginner',
    duration: '3 minutes',
    steps: [
      {
        title: 'Navigate to Projects Page',
        description:
          'Click on "Projects" in the left sidebar to view all available Brightway projects.',
        action: 'Click "Projects" in the sidebar menu',
      },
      {
        title: 'View Current Project',
        description:
          'The currently active project is highlighted and shows a "Current Project" badge.',
        action: 'Identify which project is currently active',
      },
      {
        title: 'Select a New Project',
        description:
          'Browse the list of projects. Each card shows the project name and number of databases it contains.',
        action: 'Look at the available projects',
      },
      {
        title: 'Switch Project',
        description:
          'Click "Switch to Project" on any project card. A confirmation may appear if you have unsaved work.',
        action: 'Click "Switch to Project" on a different project',
      },
      {
        title: 'Wait for Switch',
        description:
          'The page will reload to ensure clean state. This takes 1-2 seconds. Brightway will change its current project.',
        action: 'Wait for the page to reload',
      },
      {
        title: 'Verify Switch',
        description:
          'Check the header - it should now show the new project name. The Projects page will show the new project as active.',
        action: 'Confirm the new project name in the header',
      },
      {
        title: 'Explore New Project',
        description:
          'Navigate to Databases or Activities to see the content of the new project. Each project has its own databases and activities.',
        action: 'Click "Databases" to see the new project\'s databases',
      },
    ],
    tips: [
      'Project switching is instant after the page reload',
      'Each project has completely independent databases',
      'The current project name is always visible in the header',
      'You can have many projects for different studies or clients',
      'Switching projects changes the global Brightway state',
    ],
    pitfalls: [
      'Switching projects reloads the page - unsaved work may be lost',
      'Different projects may have different databases installed',
      'Some projects may be empty if newly created',
      'Background calculations are cancelled when switching',
    ],
  },
  {
    id: 'create-project',
    title: 'Create a New Project',
    desc: 'Start fresh projects',
    icon: Rocket,
    difficulty: 'Beginner',
    duration: '2 minutes',
    steps: [
      {
        title: 'Go to Projects Page',
        description:
          'Navigate to the Projects page via the sidebar.',
        action: 'Click "Projects" in the sidebar',
      },
      {
        title: 'Click Create Project',
        description:
          'Look for a "Create Project" or "+ New Project" button, typically at the top of the projects list.',
        action: 'Click the "Create Project" button',
      },
      {
        title: 'Enter Project Name',
        description:
          'A dialog will appear asking for a project name. Choose a descriptive name (e.g., "My LCA Study 2025").',
        action: 'Type a name for your new project',
      },
      {
        title: 'Confirm Creation',
        description:
          'Click "Create" to create the project. Brightway will initialize a new empty project in its database.',
        action: 'Click "Create" to confirm',
      },
      {
        title: 'Verify Creation',
        description:
          'The new project should appear in the projects list with 0 databases initially.',
        action: 'Find your new project in the list',
      },
      {
        title: 'Switch to New Project',
        description:
          'Click "Switch to Project" on your new project to start working with it.',
        action: 'Switch to your newly created project',
      },
      {
        title: 'Add Databases',
        description:
          'New projects are empty. You\'ll need to import databases (ecoinvent, USEEIO, etc.) or create custom ones.',
        action: 'Go to Databases to import or create databases',
      },
    ],
    tips: [
      'Use descriptive project names that indicate their purpose',
      'New projects start empty - you need to import or create databases',
      'Project names must be unique',
      'Consider organizing projects by client, study, or year',
      'Empty projects use minimal disk space',
    ],
    pitfalls: [
      'Project names cannot contain special characters in some cases',
      'Empty projects don\'t have any databases or activities',
      'You cannot rename projects (yet) - choose names carefully',
      'Deleting projects is permanent (data loss)',
    ],
  },
  {
    id: 'backup-project',
    title: 'Backup a Project',
    desc: 'Download project backups',
    icon: Download,
    difficulty: 'Beginner',
    duration: '3 minutes',
    steps: [
      {
        title: 'Navigate to Projects',
        description:
          'Go to the Projects page to see all your projects.',
        action: 'Click "Projects" in the sidebar',
      },
      {
        title: 'Find Project to Backup',
        description:
          'Locate the project you want to backup in the projects list.',
        action: 'Find your project in the list',
      },
      {
        title: 'Click Backup Button',
        description:
          'On the project card, look for a "Backup" or download icon button.',
        action: 'Click the "Backup" or download button',
      },
      {
        title: 'Wait for Backup Creation',
        description:
          'Brightway will create a .tar.gz archive of the project. This may take a few seconds for large projects.',
        action: 'Wait for the backup file to be created',
      },
      {
        title: 'Download the Backup',
        description:
          'Your browser will download a file named like "projectname.backup.tar.gz". Save it in a safe location.',
        action: 'Save the downloaded backup file',
      },
      {
        title: 'Verify the Backup',
        description:
          'Check your downloads folder for the backup file. The file size should reflect the project\'s content.',
        action: 'Verify the backup file was downloaded',
      },
      {
        title: 'Store Backup Safely',
        description:
          'Move the backup to a secure location like external storage or cloud backup. Consider regular backups for important projects.',
        action: 'Store the backup file securely',
      },
    ],
    tips: [
      'Backup projects before major changes or database imports',
      'Store backups in multiple locations for redundancy',
      'Backup files contain all project databases and data',
      'Regular backups prevent data loss',
      'Backup file size depends on project content',
    ],
    pitfalls: [
      'Large projects (>1GB) may take time to backup',
      'Browser may block large downloads - check settings',
      'Backup format is Brightway-specific (.tar.gz)',
      'Restore functionality may not be available in the UI (use command line)',
      'Backups don\'t include application settings',
    ],
  },
  {
    id: 'graph-browser',
    title: 'Use the Graph Browser',
    desc: 'Visualize relationships',
    icon: GitBranch,
    difficulty: 'Advanced',
    duration: '10 minutes',
    steps: [
      {
        title: 'Navigate to Graph Browser',
        description:
          'Click on "Graph" in the left sidebar to open the graph visualization page.',
        action: 'Click "Graph" in the sidebar menu',
      },
      {
        title: 'Select a Root Activity',
        description:
          'Use the activity selector to choose a root activity for the graph. This will be the center of your supply chain visualization.',
        action: 'Click "Select Activity" and choose an activity',
      },
      {
        title: 'Set Graph Depth',
        description:
          'Choose how many levels of the supply chain to display (1-3). Higher depths show more detail but may be slower.',
        action: 'Select depth level (try 2 for a balanced view)',
      },
      {
        title: 'Apply Cutoff Threshold',
        description:
          'Set a cutoff value (e.g., 0.01 = 1%) to hide small contributions. This simplifies the graph.',
        action: 'Set cutoff to 0.01 (1%)',
      },
      {
        title: 'Generate Graph',
        description:
          'Click "Generate Graph" to create the visualization. This may take a few seconds for complex supply chains.',
        action: 'Click "Generate Graph" and wait',
      },
      {
        title: 'Explore the Visualization',
        description:
          'The graph shows activities as nodes and exchanges as edges. Node size represents contribution to impact.',
        action: 'Pan and zoom to explore the graph',
      },
      {
        title: 'Click on Nodes',
        description:
          'Click on any node to see activity details. Double-click to expand/collapse its inputs.',
        action: 'Click nodes to see details',
      },
      {
        title: 'Identify Hotspots',
        description:
          'Large nodes and thick edges indicate major contributors. Use this to identify improvement opportunities.',
        action: 'Find the largest nodes in the graph',
      },
      {
        title: 'Export Visualization',
        description:
          'Use the export button to save the graph as an image (PNG/SVG) for reports and presentations.',
        action: 'Click "Export" and choose a format',
      },
      {
        title: 'Adjust and Re-generate',
        description:
          'Experiment with different depths and cutoffs to find the most insightful visualization.',
        action: 'Try different settings and regenerate',
      },
    ],
    tips: [
      'Start with depth=2 and cutoff=1% for balanced visualizations',
      'Use graph to identify supply chain hotspots',
      'Larger nodes = bigger environmental impact',
      'Colors can indicate different activity types or databases',
      'Interactive exploration helps understand supply chains',
    ],
    pitfalls: [
      'Very deep graphs (depth > 3) can be slow and cluttered',
      'Low cutoff values create very complex graphs',
      'Some activities have circular dependencies (loops)',
      'Graph generation may timeout for huge supply chains',
      'Browser performance varies with graph complexity',
    ],
  },
]
