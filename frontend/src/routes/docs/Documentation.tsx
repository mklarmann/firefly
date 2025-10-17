/**
 * Documentation Page - Enhanced Version
 *
 * Comprehensive project documentation with beautiful UI
 */

import React, { useState } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Book,
  Search,
  ChevronRight,
  Home,
  Rocket,
  Code,
  FileText,
  HelpCircle,
  Wrench,
  CheckCircle2,
  Clock,
  AlertCircle,
  Zap,
  Shield,
  Users,
  Database,
  Terminal,
  Globe,
  GitBranch,
  Package,
  PlayCircle,
  Settings,
  Download,
  ExternalLink,
  Star,
  TrendingUp,
  Target,
  Layers,
  Box,
  Sparkles,
  ChevronDown,
  Lightbulb,
  AlertTriangle,
  GraduationCap
} from 'lucide-react'
import { tutorials } from './tutorialData'

export function Documentation() {
  const [activeSection, setActiveSection] = useState('introduction')
  const [searchQuery, setSearchQuery] = useState('')

  const sections = [
    { id: 'introduction', title: 'Introduction', icon: Home, category: 'Getting Started' },
    { id: 'motivation', title: 'Project Motivation', icon: Target, category: 'Getting Started' },
    { id: 'history', title: 'Project History', icon: FileText, category: 'Getting Started' },
    { id: 'architecture', title: 'Architecture', icon: Layers, category: 'Technical' },
    { id: 'features', title: 'Feature Set', icon: Sparkles, category: 'Technical' },
    { id: 'getting-started', title: 'Getting Started', icon: Rocket, category: 'Guides' },
    { id: 'tutorials', title: 'Usage Tutorials', icon: Book, category: 'Guides' },
    { id: 'api', title: 'API Reference', icon: Code, category: 'Reference' },
    { id: 'development', title: 'Development Guide', icon: Wrench, category: 'Reference' },
    { id: 'deployment', title: 'Deployment', icon: Globe, category: 'Reference' },
    { id: 'troubleshooting', title: 'Troubleshooting', icon: HelpCircle, category: 'Reference' },
  ]

  const filteredSections = sections.filter(section =>
    section.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const categories = Array.from(new Set(sections.map(s => s.category)))

  return (
    <div className="h-full flex gap-6">
      {/* Sidebar Navigation */}
      <div className="w-72 bg-card border rounded-lg p-6 space-y-6 shadow-sm">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <img
              src="/src-tauri/icons/firefly-3.webp"
              alt="Brightway Firefly Logo"
              className="h-12 w-12 rounded-lg"
            />
            <div>
              <h2 className="font-bold text-lg">Documentation</h2>
              <p className="text-xs text-muted-foreground">Brightway Firefly</p>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documentation..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Navigation by Category */}
        <ScrollArea className="h-[calc(100vh-18rem)]">
          <nav className="space-y-6">
            {categories.map((category) => (
              <div key={category} className="space-y-1">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">
                  {category}
                </h3>
                {filteredSections
                  .filter(s => s.category === category)
                  .map((section) => {
                    const Icon = section.icon
                    return (
                      <button
                        key={section.id}
                        onClick={() => setActiveSection(section.id)}
                        className={`
                          w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
                          transition-all duration-200
                          ${
                            activeSection === section.id
                              ? 'bg-primary text-primary-foreground shadow-sm'
                              : 'hover:bg-muted/50'
                          }
                        `}
                      >
                        <Icon className="h-4 w-4 flex-shrink-0" />
                        <span className="flex-1 text-left font-medium">{section.title}</span>
                        {activeSection === section.id && (
                          <ChevronRight className="h-4 w-4 flex-shrink-0" />
                        )}
                      </button>
                    )
                  })}
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* Quick Links */}
        <div className="border-t pt-4 space-y-2">
          <a
            href="http://brightway.eaternity.ch"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
          >
            <Globe className="h-3 w-3" />
            Production App
          </a>
          <a
            href="http://localhost:8000/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            API Docs (Swagger)
          </a>
          <a
            href="https://docs.brightway.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            Brightway Documentation
          </a>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 bg-card border rounded-lg shadow-sm">
        <ScrollArea className="h-[calc(100vh-2rem)]">
          <div className="p-8 max-w-5xl">
            {activeSection === 'introduction' && <IntroductionSection />}
            {activeSection === 'motivation' && <MotivationSection />}
            {activeSection === 'history' && <HistorySection />}
            {activeSection === 'architecture' && <ArchitectureSection />}
            {activeSection === 'features' && <FeaturesSection />}
            {activeSection === 'getting-started' && <GettingStartedSection />}
            {activeSection === 'tutorials' && <TutorialsSection />}
            {activeSection === 'api' && <ApiSection />}
            {activeSection === 'development' && <DevelopmentSection />}
            {activeSection === 'deployment' && <DeploymentSection />}
            {activeSection === 'troubleshooting' && <TroubleshootingSection />}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}

// Section Components

function IntroductionSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-4 mb-4">
          <img
            src="/src-tauri/icons/firefly-3.webp"
            alt="Brightway Firefly Logo"
            className="h-20 w-20 rounded-xl"
          />
          <div>
            <h1 className="text-4xl font-bold mb-1">Introduction</h1>
            <p className="text-muted-foreground">Welcome to Brightway Firefly</p>
          </div>
        </div>
      </div>

      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader>
          <CardTitle className="text-2xl">What is Brightway Firefly?</CardTitle>
          <CardDescription className="text-base">
            A modern, web-based interface for Life Cycle Assessment
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-lg leading-relaxed">
            <strong>Brightway Firefly</strong> is a powerful web application
            that brings the capabilities of the Brightway2 LCA framework to your browser. Browse activities,
            perform calculations, and manage your LCA data with a beautiful, modern interface.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-yellow-500" />
              Fast & Responsive
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Client-side pagination and fuzzy search provide instant results.
              Response times under 100ms for most operations.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-blue-500" />
              Web-Based
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Access your LCA data from anywhere with a web browser.
              No installation required - just open and start working.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-green-500" />
              Type-Safe
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Built with TypeScript and Pydantic for maximum reliability.
              Catch errors at compile-time, not runtime.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-purple-500" />
              Multi-User Architecture
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Fully implemented multi-user support with dedicated worker processes,
              JWT authentication, and Redis session management.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-blue-500/50 bg-blue-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-blue-500" />
            Current Status: Phase 3.3 Complete
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <p className="text-sm">
              Production-ready single-user application with comprehensive feature set:
            </p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span>29 automated tests</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span>Full activity browsing</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span>LCA calculations</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span>Exchange management</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-3 gap-4 text-center">
        <div className="p-4 bg-muted/30 rounded-lg">
          <div className="text-3xl font-bold text-primary mb-1">29</div>
          <div className="text-sm text-muted-foreground">Automated Tests</div>
        </div>
        <div className="p-4 bg-muted/30 rounded-lg">
          <div className="text-3xl font-bold text-primary mb-1">&lt;100ms</div>
          <div className="text-sm text-muted-foreground">Response Time</div>
        </div>
        <div className="p-4 bg-muted/30 rounded-lg">
          <div className="text-3xl font-bold text-primary mb-1">100%</div>
          <div className="text-sm text-muted-foreground">Type Safe</div>
        </div>
      </div>
    </div>
  )
}

function MotivationSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <Target className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">Project Motivation</h1>
            <p className="text-muted-foreground">Why we built Brightway Firefly</p>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border-red-500/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <AlertCircle className="h-5 w-5" />
              The Problem
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-medium">The original Activity Browser has limitations:</p>
            <div className="space-y-2">
              {[
                { icon: Box, text: 'Desktop-Only', desc: 'Requires installation on each machine' },
                { icon: Users, text: 'Single-User', desc: 'No collaborative work support' },
                { icon: Package, text: 'PyQt Dependency', desc: 'Complex GUI framework' },
                { icon: Globe, text: 'No Web Access', desc: 'Cannot access remotely' },
              ].map((item, i) => (
                <div key={i} className="flex gap-3 items-start p-3 bg-muted/30 rounded-lg">
                  <item.icon className="h-5 w-5 text-red-500 mt-0.5" />
                  <div>
                    <div className="font-medium text-sm">{item.text}</div>
                    <div className="text-xs text-muted-foreground">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-green-500/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-600 dark:text-green-400">
              <CheckCircle2 className="h-5 w-5" />
              The Solution
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-medium">Brightway Firefly addresses these issues:</p>
            <div className="space-y-2">
              {[
                { icon: Globe, text: 'Web-Based', desc: 'Access from anywhere, no install' },
                { icon: Zap, text: 'Modern Stack', desc: 'React + FastAPI = fast & maintainable' },
                { icon: Users, text: 'Multi-User', desc: 'Built for concurrent access' },
                { icon: Code, text: 'RESTful API', desc: 'Easy integration with other tools' },
              ].map((item, i) => (
                <div key={i} className="flex gap-3 items-start p-3 bg-muted/30 rounded-lg">
                  <item.icon className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <div className="font-medium text-sm">{item.text}</div>
                    <div className="text-xs text-muted-foreground">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Design Philosophy
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3">
            {[
              { title: 'Start with MVP', desc: 'Build a working single-user version first' },
              { title: 'Iterate Based on Feedback', desc: 'Add features users actually need' },
              { title: 'Performance Matters', desc: 'Sub-second response times for common operations' },
              { title: 'Type Safety', desc: 'TypeScript + Pydantic = fewer runtime errors' },
              { title: 'Test Everything', desc: '29 automated tests ensure reliability' },
            ].map((item, i) => (
              <li key={i} className="flex gap-3 items-start">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">
                  {i + 1}
                </div>
                <div>
                  <div className="font-medium">{item.title}</div>
                  <div className="text-sm text-muted-foreground">{item.desc}</div>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}

function HistorySection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <FileText className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">Project History</h1>
            <p className="text-muted-foreground">Development timeline and milestones</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {[
          {
            phase: 'Phase 0',
            title: 'Foundation',
            period: 'Week 1',
            status: 'complete',
            description: 'Project structure, Docker, FastAPI + React skeleton',
            achievements: ['Repository setup', 'CI/CD pipeline', 'Development environment'],
          },
          {
            phase: 'Phase 1',
            title: 'Single-User MVP',
            period: 'Weeks 2-4',
            status: 'complete',
            description: 'Core Brightway integration and basic UI',
            achievements: ['RESTful API (5 endpoints)', 'Pagination & search', '11 backend tests'],
          },
          {
            phase: 'Phase 1.5',
            title: 'Enhanced UX',
            period: 'Weeks 5-6',
            status: 'complete',
            description: 'Improved user experience and testing',
            achievements: ['Project switching', 'Fuzzy search (Fuse.js)', '18 E2E tests', 'shadcn/ui integration'],
          },
          {
            phase: 'Phase 2',
            title: 'Multi-User Architecture',
            period: 'Weeks 6-7',
            status: 'complete',
            description: 'Multi-user architecture with process manager',
            achievements: ['Process Manager', 'JWT authentication', 'Worker processes', 'Redis sessions'],
          },
          {
            phase: 'Phase 3.1',
            title: 'LCA Calculations',
            period: 'Week 8',
            status: 'complete',
            description: 'Full LCA calculation capabilities',
            achievements: ['LCIA methods', 'bw2calc integration', 'Contribution analysis', 'Results display'],
          },
          {
            phase: 'Phase 3.3',
            title: 'Exchange Management',
            period: 'Week 9',
            status: 'complete',
            description: 'Activity editing capabilities',
            achievements: ['Add/delete exchanges', 'Cross-database search', 'Real-time search', 'Edit mode'],
          },
          {
            phase: 'Phase 3.2',
            title: 'Results Visualization',
            period: 'Next',
            status: 'next',
            description: 'Advanced results visualization and export',
            achievements: ['Charts & graphs', 'CSV/Excel export', 'Comparison views', 'Saved configurations'],
          },
        ].map((item, i) => {
          const Icon =
            item.status === 'complete' ? CheckCircle2 :
            item.status === 'next' ? PlayCircle :
            Clock

          const borderColor =
            item.status === 'complete' ? 'border-green-500' :
            item.status === 'next' ? 'border-blue-500' :
            'border-gray-400'

          const bgColor =
            item.status === 'complete' ? 'bg-green-500/10' :
            item.status === 'next' ? 'bg-blue-500/10' :
            'bg-gray-500/10'

          const textColor =
            item.status === 'complete' ? 'text-green-700 dark:text-green-400' :
            item.status === 'next' ? 'text-blue-700 dark:text-blue-400' :
            'text-gray-700 dark:text-gray-400'

          return (
            <Card key={i} className={`border-l-4 ${borderColor} ${bgColor}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <Icon className={`h-6 w-6 ${textColor}`} />
                    <div>
                      <CardTitle className={textColor}>
                        {item.phase}: {item.title}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {item.period} • {item.description}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant={item.status === 'complete' ? 'default' : 'secondary'}>
                    {item.status === 'complete' ? 'Complete' :
                     item.status === 'next' ? 'In Progress' :
                     'Planned'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {item.achievements.map((achievement, j) => (
                    <Badge key={j} variant="outline" className="text-xs">
                      {achievement}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function ArchitectureSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <Layers className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">Architecture Overview</h1>
            <p className="text-muted-foreground">Technical stack and system design</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="stack">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="stack">Technology Stack</TabsTrigger>
          <TabsTrigger value="architecture">Architecture</TabsTrigger>
        </TabsList>

        <TabsContent value="stack" className="space-y-4 mt-6">
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Terminal className="h-5 w-5 text-primary" />
                  Backend Stack
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { name: 'FastAPI', version: '0.109.0', desc: 'Modern async web framework' },
                  { name: 'Brightway2', version: '2.4.7', desc: 'LCA framework (stable)' },
                  { name: 'Pydantic', version: '2.10+', desc: 'Data validation' },
                  { name: 'Python', version: '3.10+', desc: 'Programming language' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <div>
                      <div className="font-medium text-sm">{item.name}</div>
                      <div className="text-xs text-muted-foreground">{item.desc}</div>
                    </div>
                    <Badge variant="outline">{item.version}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Code className="h-5 w-5 text-primary" />
                  Frontend Stack
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { name: 'React', version: '19', desc: 'UI library with hooks' },
                  { name: 'TypeScript', version: 'Latest', desc: 'Type-safe JavaScript' },
                  { name: 'Vite', version: '7', desc: 'Fast build tool' },
                  { name: 'Tauri', version: '2.1', desc: 'Desktop app framework' },
                  { name: 'Tailwind CSS', version: '4', desc: 'Utility-first CSS' },
                  { name: 'Zustand', version: '5', desc: 'State management' },
                  { name: 'shadcn/ui', version: 'Latest', desc: 'UI components' },
                  { name: 'TanStack Router', version: '1.93+', desc: 'Type-safe routing' },
                  { name: 'TanStack Query', version: '5.67+', desc: 'Server state caching' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-2 bg-muted/30 rounded">
                    <div>
                      <div className="font-medium text-sm">{item.name}</div>
                      <div className="text-xs text-muted-foreground">{item.desc}</div>
                    </div>
                    <Badge variant="outline">{item.version}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="architecture" className="space-y-4 mt-6">
          <Card className="border-green-500/30">
            <CardHeader>
              <CardTitle>Multi-User Architecture (✅ Implemented)</CardTitle>
              <CardDescription>One worker per project - multiple users can collaborate on the same project</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-muted/30 p-6 rounded-lg font-mono text-xs">
                <div className="text-center space-y-2">
                  <div className="flex gap-2 justify-center flex-wrap mb-2">
                    <div className="bg-blue-500/10 border border-blue-500/30 p-2 rounded">
                      User A
                    </div>
                    <div className="bg-blue-500/10 border border-blue-500/30 p-2 rounded">
                      User B
                    </div>
                    <div className="bg-blue-500/10 border border-blue-500/30 p-2 rounded">
                      User C
                    </div>
                  </div>
                  <div className="text-muted-foreground">↓ React Frontend ↓</div>
                  <div className="bg-green-500/10 border border-green-500/30 p-2 rounded inline-block">
                    FastAPI Coordinator + JWT Auth
                  </div>
                  <div className="text-muted-foreground">↓</div>
                  <div className="bg-purple-500/10 border border-purple-500/30 p-2 rounded inline-block">
                    Process Manager
                  </div>
                  <div className="text-muted-foreground text-[10px]">
                    ↓ request_queue / response_queue ↓
                  </div>
                  <div className="flex gap-2 justify-center flex-wrap">
                    <div className="bg-orange-500/10 border border-orange-500/30 p-2 rounded">
                      Worker 1<br/>(Project: ecoinvent)<br/>
                      <span className="text-[9px] opacity-70">Users A & B</span>
                    </div>
                    <div className="bg-orange-500/10 border border-orange-500/30 p-2 rounded">
                      Worker 2<br/>(Project: test)<br/>
                      <span className="text-[9px] opacity-70">User C</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <div className="flex items-start gap-2">
                  <Layers className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="font-medium text-sm mb-1">Key Architecture Detail</div>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p><strong>Workers are per PROJECT, not per user!</strong> When multiple users work on the same project (e.g., "ecoinvent"), they share the same worker process.</p>
                      <p>Each worker has two multiprocessing Queues (request_queue and response_queue) that serialize concurrent access, ensuring data consistency even when multiple users edit simultaneously.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {[
                  { icon: Users, title: 'Multi-User Collaboration', desc: 'Multiple users work on same project' },
                  { icon: Shield, title: 'JWT Auth', desc: 'Secure token-based authentication' },
                  { icon: Database, title: 'Queue-based Coordination', desc: 'Request/response queues serialize access' },
                  { icon: Layers, title: 'One Worker Per Project', desc: 'Workers indexed by project name' },
                ].map((item, i) => (
                  <div key={i} className="flex gap-3 items-start p-3 bg-muted/30 rounded-lg">
                    <item.icon className="h-5 w-5 text-green-500 mt-0.5" />
                    <div>
                      <div className="font-medium text-sm">{item.title}</div>
                      <div className="text-xs text-muted-foreground">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function FeaturesSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <Sparkles className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">Feature Set</h1>
            <p className="text-muted-foreground">Complete overview of capabilities</p>
          </div>
        </div>
      </div>

      <Card className="border-green-500/30 bg-green-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-500" />
            Completed Features
          </CardTitle>
          <CardDescription>Production-ready features available now</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {[
            {
              category: 'Project Management',
              icon: GitBranch,
              features: [
                'List projects with database counts',
                'Switch between projects',
                'Create new projects',
                'Backup projects (.tar.gz)',
              ],
            },
            {
              category: 'Activity Browsing',
              icon: Database,
              features: [
                'Paginated lists (50 per page)',
                'Full pagination controls (First/Previous/Next/Last)',
                'Activity metadata display',
                'Fast navigation (<1 second page transitions)',
              ],
            },
            {
              category: 'Fuzzy Search',
              icon: Search,
              features: [
                'Typo-tolerant search (find "electricity" even with typos)',
                'Partial matching on names and codes',
                'Real-time results',
                'Powered by Fuse.js',
              ],
            },
            {
              category: 'Activity Details',
              icon: FileText,
              features: [
                'Side panel modal',
                'Grouped exchanges (Production/Technosphere/Biosphere)',
                'Color-coded exchange types',
                'Complete activity metadata',
              ],
            },
            {
              category: 'LCA Calculations',
              icon: TrendingUp,
              features: [
                'Select from all available LCIA methods',
                'Choose functional unit (activity + amount)',
                'Calculate environmental impacts',
                'Contribution analysis (top 10 activities)',
                'Scientific notation support',
              ],
            },
            {
              category: 'Exchange Management',
              icon: Settings,
              features: [
                'Add exchanges with cross-database search',
                'Delete exchanges with confirmation',
                'Edit mode toggle',
                'Real-time search with debouncing',
                'Persistent changes to Brightway database',
              ],
            },
          ].map((section, i) => (
            <div key={i}>
              <h3 className="flex items-center gap-2 font-semibold text-lg mb-3">
                <section.icon className="h-5 w-5 text-primary" />
                {section.category}
              </h3>
              <div className="grid gap-2">
                {section.features.map((feature, j) => (
                  <div key={j} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>{feature}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-blue-500/30 bg-blue-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-500" />
            Coming Soon
          </CardTitle>
          <CardDescription>Features planned for upcoming releases</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2">
            {[
              'Results visualization (charts, export)',
              'Edit exchange amounts inline',
              'Formula and uncertainty support',
              'Bulk operations',
              'Duplicate activities',
            ].map((feature, i) => (
              <div key={i} className="flex items-start gap-2 text-sm">
                <Clock className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function GettingStartedSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <Rocket className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">Getting Started</h1>
            <p className="text-muted-foreground">Quick setup guide for new users</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="desktop">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="desktop">
            <Download className="h-4 w-4 mr-2" />
            Desktop App
          </TabsTrigger>
          <TabsTrigger value="docker">
            <Package className="h-4 w-4 mr-2" />
            Docker
          </TabsTrigger>
          <TabsTrigger value="local">
            <Terminal className="h-4 w-4 mr-2" />
            Local Dev
          </TabsTrigger>
        </TabsList>

        <TabsContent value="desktop" className="space-y-4 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Option 1: Desktop Application (Easiest)</CardTitle>
              <CardDescription>Pre-built installers for all platforms</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>Download the latest installer for your platform:</p>
              <div className="grid gap-3">
                {[
                  {
                    platform: 'macOS',
                    file: 'Latest macOS Installer (.dmg)',
                    desc: 'Apple Silicon + Intel universal binary',
                    url: 'https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases/permalink/latest/downloads/binaries/Activity-Browser-macos-universal.dmg',
                    note: 'Right-click → Open first time to bypass Gatekeeper'
                  },
                  {
                    platform: 'Windows',
                    file: 'Latest Windows Installer (.msi)',
                    desc: 'Windows 10/11 (x64)',
                    url: 'https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases/permalink/latest/downloads/binaries/Activity-Browser-windows-x64.msi',
                    note: null
                  },
                  {
                    platform: 'Linux',
                    file: 'Latest Linux Package (.deb)',
                    desc: 'Debian/Ubuntu (x64)',
                    url: 'https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases/permalink/latest/downloads/binaries/activity-browser_amd64.deb',
                    note: 'Install with: sudo dpkg -i activity-browser_*_amd64.deb'
                  },
                ].map((item, i) => (
                  <div key={i} className="p-4 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="font-medium text-lg mb-1">{item.platform}</div>
                        <div className="text-sm text-muted-foreground mb-2">{item.desc}</div>
                        <code className="text-xs bg-muted px-2 py-1 rounded">{item.file}</code>
                        {item.note && (
                          <div className="flex items-start gap-2 mt-3 p-2 bg-blue-500/10 border border-blue-500/30 rounded">
                            <AlertCircle className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                            <p className="text-xs text-muted-foreground">{item.note}</p>
                          </div>
                        )}
                      </div>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors whitespace-nowrap"
                      >
                        <Download className="h-4 w-4" />
                        Download
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="font-medium mb-1 text-sm">Always Up-to-Date</div>
                    <p className="text-xs text-muted-foreground">
                      These links automatically point to the latest release. For specific versions or release notes, visit the{' '}
                      <a
                        href="https://gitlab.com/eaternity/brightcon/web-activity-browser/-/releases"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:text-primary/80 transition-colors underline"
                      >
                        Releases page
                      </a>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gradient-to-br from-primary/5 to-transparent border border-primary/20 rounded-lg">
                <div className="flex items-start gap-3">
                  <Globe className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="font-medium mb-1">Web Application (No Installation)</div>
                    <p className="text-sm text-muted-foreground mb-2">
                      Prefer not to install? Access the application directly in your browser:
                    </p>
                    <a
                      href="http://brightway.eaternity.ch"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition-colors font-medium"
                    >
                      <span>http://brightway.eaternity.ch</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="docker" className="space-y-4 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Option 2: Docker (Recommended for Development)</CardTitle>
              <CardDescription>Quick setup with Docker Compose</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div>
                  <div className="text-sm font-medium mb-2">1. Clone the repository</div>
                  <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                    <code>git clone &lt;repository-url&gt;{'\n'}cd web-activity-browser</code>
                  </pre>
                </div>

                <div>
                  <div className="text-sm font-medium mb-2">2. Start with Docker Compose</div>
                  <pre className="bg-muted p-3 rounded-lg text-sm">
                    <code>docker-compose up -d</code>
                  </pre>
                </div>

                <div>
                  <div className="text-sm font-medium mb-2">3. Create test data</div>
                  <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                    <code>docker-compose exec backend python tests/fixtures/create_test_project.py</code>
                  </pre>
                </div>

                <div>
                  <div className="text-sm font-medium mb-2">4. Visit the application</div>
                  <pre className="bg-muted p-3 rounded-lg text-sm">
                    <code>http://localhost:5173</code>
                  </pre>
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5" />
                <div>
                  <div className="font-medium text-sm">Success!</div>
                  <div className="text-xs text-muted-foreground">You're ready to start using Brightway Firefly</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="local" className="space-y-4 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Option 3: Local Development</CardTitle>
              <CardDescription>Manual setup for development</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div>
                  <div className="text-sm font-medium mb-2">Backend Setup</div>
                  <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                    <code>{`cd backend
uv sync
uv run python tests/fixtures/create_test_project.py
uv run python app/main.py`}</code>
                  </pre>
                </div>

                <div>
                  <div className="text-sm font-medium mb-2">Frontend Setup (New Terminal)</div>
                  <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                    <code>{`cd frontend
nvm use  # Switches to Node.js 24.10.0
npm install
cp .env.example .env
npm run dev  # Web app on http://localhost:5173

# OR: Run Tauri desktop app
npm run tauri:dev`}</code>
                  </pre>
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <AlertCircle className="h-5 w-5 text-blue-500 mt-0.5" />
                <div>
                  <div className="font-medium text-sm">Prerequisites</div>
                  <div className="text-xs text-muted-foreground">
                    Python 3.10+, Node.js 24.10+, Rust (for Tauri), uv package manager
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            Access the Production App
          </CardTitle>
          <CardDescription>Scan the QR code or visit the URL directly</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-6">
            <div className="w-full">
              <img
                src="/qr-code.svg"
                alt="QR Code for http://brightway.eaternity.ch"
                className="w-full aspect-square"
              />
            </div>
            <div className="w-full space-y-4 text-center">
              <div>
                <p className="text-sm text-muted-foreground mb-3">
                  The production application is hosted at:
                </p>
                <a
                  href="http://brightway.eaternity.ch"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium text-lg"
                >
                  <Globe className="h-5 w-5" />
                  http://brightway.eaternity.ch
                  <ExternalLink className="h-5 w-5" />
                </a>
              </div>
              <div className="p-4 bg-muted/30 rounded-lg max-w-2xl mx-auto">
                <p className="text-sm text-muted-foreground">
                  <strong>Note:</strong> The production deployment includes all features from this documentation.
                  Simply scan the QR code with your mobile device or visit the URL on any device.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle>Next Steps</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2">
            {[
              'Explore the included test project',
              'Browse activities and databases',
              'Try the fuzzy search feature',
              'Perform your first LCA calculation',
              'Read the Tutorials section for detailed guides',
            ].map((step, i) => (
              <li key={i} className="flex gap-3 items-start">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">
                  {i + 1}
                </div>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}

function TutorialsSection() {
  const [openTutorials, setOpenTutorials] = React.useState<string[]>([])

  const toggleTutorial = (id: string) => {
    setOpenTutorials((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-3 bg-gradient-to-br from-violet-500/10 to-purple-500/10 rounded-xl border border-violet-500/20">
          <GraduationCap className="h-7 w-7 text-violet-600 dark:text-violet-400" />
        </div>
        <div>
          <h1 className="text-4xl font-bold mb-1">Interactive Tutorials</h1>
          <p className="text-muted-foreground">
            Hands-on guides to master Brightway Firefly
          </p>
        </div>
      </div>

      <Card className="border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-purple-500/5">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-violet-500/10 rounded-lg">
              <GraduationCap className="h-6 w-6 text-violet-600" />
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-semibold mb-2">
                Learning Path Overview
              </h2>
              <p className="text-muted-foreground mb-4">
                Follow these tutorials in order to build your skills from basic
                navigation to advanced LCA workflows. Each tutorial includes
                step-by-step instructions, practical examples, and tips from
                experts.
              </p>
              <div className="grid md:grid-cols-3 gap-4 mt-4">
                <div className="flex items-center gap-2">
                  <Badge className="bg-green-500/10 text-green-600 hover:bg-green-500/20">
                    Beginner
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    5 tutorials
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-blue-500/10 text-blue-600 hover:bg-blue-500/20">
                    Intermediate
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    3 tutorials
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-purple-500/10 text-purple-600 hover:bg-purple-500/20">
                    Advanced
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    2 tutorials
                  </span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6">
        {tutorials.map((tutorial, idx) => {
          const Icon = tutorial.icon
          const isOpen = openTutorials.includes(tutorial.id)

          return (
            <Card
              key={tutorial.id}
              className="hover:border-violet-500/30 transition-all duration-300 hover:shadow-lg"
            >
              <CardContent className="p-6">
                <Collapsible
                  open={isOpen}
                  onOpenChange={() => toggleTutorial(tutorial.id)}
                >
                  <CollapsibleTrigger className="w-full">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-violet-500/10 rounded-xl">
                        <Icon className="h-6 w-6 text-violet-600" />
                      </div>
                      <div className="flex-1 text-left">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <h3 className="text-xl font-semibold mb-2">
                              {idx + 1}. {tutorial.title}
                            </h3>
                            <p className="text-muted-foreground mb-3">
                              {tutorial.desc}
                            </p>
                          </div>
                          <div className="flex flex-col gap-2 items-end">
                            <Badge
                              className={
                                tutorial.difficulty === 'Beginner'
                                  ? 'bg-green-500/10 text-green-600'
                                  : tutorial.difficulty === 'Intermediate'
                                    ? 'bg-blue-500/10 text-blue-600'
                                    : 'bg-purple-500/10 text-purple-600'
                              }
                            >
                              {tutorial.difficulty}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              <Clock className="h-3 w-3 mr-1" />
                              {tutorial.duration}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-violet-600 mt-4">
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                          />
                          <span>
                            {isOpen
                              ? 'Click to collapse'
                              : 'Click to expand for detailed instructions'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CollapsibleTrigger>

                  <CollapsibleContent className="mt-6 pt-6 border-t space-y-6">
                    {/* Steps Section */}
                    <div>
                      <h4 className="font-semibold text-lg mb-4 flex items-center gap-2">
                        <span className="text-violet-600">📋</span>
                        Step-by-Step Instructions
                      </h4>
                      <div className="space-y-4">
                        {tutorial.steps.map((step, stepIdx) => (
                          <div
                            key={stepIdx}
                            className="flex gap-4 p-4 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                          >
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-violet-500/10 flex items-center justify-center text-violet-600 font-semibold">
                              {stepIdx + 1}
                            </div>
                            <div className="flex-1">
                              <h5 className="font-medium mb-1">
                                {step.title}
                              </h5>
                              <p className="text-sm text-muted-foreground mb-2">
                                {step.description}
                              </p>
                              {step.action && (
                                <div className="text-xs font-mono bg-background p-2 rounded border">
                                  {step.action}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Tips Section */}
                    <div>
                      <h4 className="font-semibold text-lg mb-4 flex items-center gap-2">
                        <Lightbulb className="h-5 w-5 text-yellow-600" />
                        Pro Tips
                      </h4>
                      <div className="space-y-2">
                        {tutorial.tips.map((tip, tipIdx) => (
                          <div
                            key={tipIdx}
                            className="flex gap-3 p-3 rounded-lg bg-yellow-500/5 border border-yellow-500/20"
                          >
                            <span className="text-yellow-600 text-lg">
                              💡
                            </span>
                            <p className="text-sm flex-1">{tip}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Pitfalls Section */}
                    <div>
                      <h4 className="font-semibold text-lg mb-4 flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-orange-600" />
                        Common Pitfalls
                      </h4>
                      <div className="space-y-2">
                        {tutorial.pitfalls.map((pitfall, pitfallIdx) => (
                          <div
                            key={pitfallIdx}
                            className="flex gap-3 p-3 rounded-lg bg-orange-500/5 border border-orange-500/20"
                          >
                            <span className="text-orange-600 text-lg">
                              ⚠️
                            </span>
                            <p className="text-sm flex-1">{pitfall}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function ApiSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <Code className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">API Reference</h1>
            <p className="text-muted-foreground">RESTful API endpoints documentation</p>
          </div>
        </div>
      </div>

      <Card className="border-purple-500/30 bg-purple-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ExternalLink className="h-5 w-5 text-purple-500" />
            Interactive API Documentation
          </CardTitle>
          <CardDescription>Try out the API with Swagger UI</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="mb-3">
            Visit the interactive Swagger UI documentation to explore and test all API endpoints:
          </p>
          <a
            href="http://localhost:8000/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
          >
            Open API Docs
            <ExternalLink className="h-4 w-4" />
          </a>
        </CardContent>
      </Card>

      <div className="grid gap-4">
        {[
          {
            category: 'Projects',
            endpoints: [
              { method: 'GET', path: '/api/v1/projects/', desc: 'List all projects' },
              { method: 'POST', path: '/api/v1/projects/{name}/switch', desc: 'Switch to project' },
            ],
          },
          {
            category: 'Databases',
            endpoints: [
              { method: 'GET', path: '/api/v1/databases/', desc: 'List databases in current project' },
            ],
          },
          {
            category: 'Activities',
            endpoints: [
              { method: 'GET', path: '/api/v1/activities/database/{db_name}', desc: 'List activities (paginated)' },
              { method: 'GET', path: '/api/v1/activities/{database}/{code}', desc: 'Get activity details' },
              { method: 'GET', path: '/api/v1/activities/search', desc: 'Search activities' },
              { method: 'POST', path: '/api/v1/activities/{db}/{code}/exchanges', desc: 'Add exchange' },
              { method: 'DELETE', path: '/api/v1/activities/{db}/{code}/exchanges/{input_db}/{input_code}', desc: 'Delete exchange' },
            ],
          },
          {
            category: 'Calculations',
            endpoints: [
              { method: 'GET', path: '/api/v1/calculations/methods', desc: 'List LCIA methods' },
              { method: 'POST', path: '/api/v1/calculations/lca', desc: 'Calculate environmental impacts' },
            ],
          },
        ].map((section, i) => (
          <Card key={i}>
            <CardHeader>
              <CardTitle className="text-lg">{section.category}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {section.endpoints.map((endpoint, j) => {
                const methodColor =
                  endpoint.method === 'GET' ? 'bg-blue-500/10 text-blue-700 dark:text-blue-400' :
                  endpoint.method === 'POST' ? 'bg-green-500/10 text-green-700 dark:text-green-400' :
                  endpoint.method === 'PUT' ? 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400' :
                  'bg-red-500/10 text-red-700 dark:text-red-400'

                return (
                  <div key={j} className="p-3 bg-muted/30 rounded-lg">
                    <div className="flex items-start gap-3 mb-1">
                      <Badge className={methodColor} variant="outline">
                        {endpoint.method}
                      </Badge>
                      <code className="text-sm flex-1 font-mono">{endpoint.path}</code>
                    </div>
                    <div className="text-sm text-muted-foreground ml-16">{endpoint.desc}</div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Base URL</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="bg-muted p-3 rounded-lg text-sm">
            <code>http://localhost:8000/api/v1</code>
          </pre>
        </CardContent>
      </Card>
    </div>
  )
}

function DevelopmentSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <Wrench className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">Development Guide</h1>
            <p className="text-muted-foreground">Contributing and development workflow</p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Prerequisites</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-3">
            {[
              { name: 'Python', version: '3.10+ (3.13 recommended)', icon: Terminal },
              { name: 'Node.js', version: '24.10+ (from .nvmrc)', icon: Code },
              { name: 'Rust', version: 'Latest stable (for Tauri)', icon: Download },
              { name: 'uv', version: 'Python package manager', icon: Package },
              { name: 'Git', version: 'Version control', icon: GitBranch },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                <item.icon className="h-5 w-5 text-primary" />
                <div>
                  <div className="font-medium text-sm">{item.name}</div>
                  <div className="text-xs text-muted-foreground">{item.version}</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="backend">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="backend">Backend</TabsTrigger>
          <TabsTrigger value="frontend">Frontend</TabsTrigger>
        </TabsList>

        <TabsContent value="backend" className="space-y-4 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Backend Development</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm font-medium mb-2">Run Development Server</div>
                <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                  <code>{`cd backend
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`}</code>
                </pre>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">Code Quality Tools</div>
                <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                  <code>{`uv run black app/       # Format code
uv run flake8 app/      # Lint
uv run pytest tests/ -v # Run tests`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="frontend" className="space-y-4 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Frontend Development</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm font-medium mb-2">Run Development Server</div>
                <pre className="bg-muted p-3 rounded-lg text-sm">
                  <code>{`cd frontend
npm run dev          # Web app (http://localhost:5173)
npm run tauri:dev    # Desktop app (Tauri)`}</code>
                </pre>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">Code Quality Tools</div>
                <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                  <code>{`npm run lint         # ESLint
npm run type-check   # TypeScript
npm run build        # Production build
npm run test:e2e:ui  # E2E tests`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="border-red-500/30 bg-red-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-500" />
            Pre-Commit Checklist (CRITICAL)
          </CardTitle>
          <CardDescription>Always run these before committing</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2">
            {[
              { task: 'Run black app/ (backend)', critical: true },
              { task: 'Run flake8 app/ (backend)', critical: false },
              { task: 'Run npm run lint (frontend)', critical: false },
              { task: 'Run tests (backend and/or frontend)', critical: false },
            ].map((item, i) => (
              <li key={i} className="flex gap-3 items-start">
                <div className={`flex-shrink-0 w-6 h-6 rounded-full ${item.critical ? 'bg-red-500/20 text-red-500' : 'bg-primary/10 text-primary'} flex items-center justify-center text-sm font-bold`}>
                  {i + 1}
                </div>
                <span className="pt-0.5">
                  {item.task}
                  {item.critical && <Badge variant="destructive" className="ml-2">CRITICAL</Badge>}
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-5 w-5 text-red-500 mt-0.5" />
              <div>
                <div className="font-medium text-sm">Warning</div>
                <div className="text-xs text-muted-foreground">
                  GitLab CI will fail if code is not formatted. Run black and eslint
                  FREQUENTLY during development, not just before commit!
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function DeploymentSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <Globe className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">Deployment</h1>
            <p className="text-muted-foreground">Deploy to development and production</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="development">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="development">Development</TabsTrigger>
          <TabsTrigger value="production">Production</TabsTrigger>
        </TabsList>

        <TabsContent value="development" className="space-y-4 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Development Deployment</CardTitle>
              <CardDescription>Quick setup for local development</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm font-medium mb-2">Option 1: Docker Compose (Recommended)</div>
                <pre className="bg-muted p-3 rounded-lg text-sm">
                  <code>docker-compose up -d</code>
                </pre>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">Option 2: Manual (Web App)</div>
                <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                  <code>{`# Terminal 1: Backend
cd backend && uv run uvicorn app.main:app --reload --port 8000

# Terminal 2: Frontend
cd frontend && npm run dev`}</code>
                </pre>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">Option 3: Desktop App (Tauri)</div>
                <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                  <code>{`cd frontend
npm run tauri:dev    # Backend bundled as sidecar`}</code>
                </pre>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="production" className="space-y-4 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Production Deployment</CardTitle>
              <CardDescription>Deploy to production environment</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm font-medium mb-2">Build Production Images</div>
                <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                  <code>docker-compose -f docker-compose.prod.yml build</code>
                </pre>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">Start Services</div>
                <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                  <code>docker-compose -f docker-compose.prod.yml up -d</code>
                </pre>
              </div>

              <div>
                <div className="text-sm font-medium mb-2">Check Status</div>
                <pre className="bg-muted p-3 rounded-lg text-sm overflow-x-auto">
                  <code>docker-compose -f docker-compose.prod.yml ps</code>
                </pre>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Card className="border-yellow-500/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-yellow-500" />
            Security Checklist
          </CardTitle>
          <CardDescription>Essential security steps for production</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[
              'Change SECRET_KEY in backend config',
              'Enable HTTPS (Let\'s Encrypt or similar)',
              'Set up authentication (JWT tokens - Phase 2)',
              'Configure firewall rules',
              'Use environment variables for secrets',
              'Enable rate limiting',
              'Set up automated backups',
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2">
                <Shield className="h-4 w-4 text-yellow-500 mt-0.5" />
                <span className="text-sm">{item}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function TroubleshootingSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-primary/10 rounded-xl">
            <HelpCircle className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="text-4xl font-bold mb-1">Troubleshooting</h1>
            <p className="text-muted-foreground">Common issues and solutions</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {[
          {
            category: 'Backend Issues',
            issues: [
              {
                problem: 'python3: command not found',
                solution: 'Try using python instead',
                code: 'python --version',
              },
              {
                problem: 'No module named \'bw2data\'',
                solution: 'Activate virtual environment and install dependencies',
                code: 'cd backend\nsource .venv/bin/activate\nuv sync',
              },
              {
                problem: 'Port 8000 already in use',
                solution: 'Kill the process or use a different port',
                code: 'lsof -ti:8000 | xargs kill',
              },
            ],
          },
          {
            category: 'Frontend Issues',
            issues: [
              {
                problem: 'CORS errors in browser console',
                solution: 'Check backend CORS configuration and restart backend',
                code: null,
              },
              {
                problem: 'Failed to fetch or Network Error',
                solution: 'Verify backend is running and VITE_API_URL is correct',
                code: 'curl http://localhost:8000/health',
              },
              {
                problem: 'Blank page or React errors',
                solution: 'Clear Vite cache and restart',
                code: 'cd frontend\nrm -rf node_modules/.vite\nnpm run dev',
              },
            ],
          },
        ].map((section, i) => (
          <Card key={i}>
            <CardHeader>
              <CardTitle>{section.category}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {section.issues.map((issue, j) => (
                <div key={j} className="space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <div className="font-medium text-sm">Issue: <code className="text-xs">{issue.problem}</code></div>
                      <div className="text-sm text-muted-foreground mt-1">
                        <strong>Solution:</strong> {issue.solution}
                      </div>
                      {issue.code && (
                        <pre className="bg-muted p-2 rounded-lg text-xs mt-2 overflow-x-auto">
                          <code>{issue.code}</code>
                        </pre>
                      )}
                    </div>
                  </div>
                  {j < section.issues.length - 1 && <div className="border-t my-3" />}
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-blue-500/30 bg-blue-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-blue-500" />
            Need More Help?
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm mb-3">
            For more detailed troubleshooting, check these resources:
          </p>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <FileText className="h-4 w-4 text-blue-500" />
              <span>QUICKSTART.md - Setup guide</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <ExternalLink className="h-4 w-4 text-blue-500" />
              <a href="https://docs.brightway.dev" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                Brightway Documentation
              </a>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <GitBranch className="h-4 w-4 text-blue-500" />
              <span>Project issue tracker (check repository)</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default Documentation
