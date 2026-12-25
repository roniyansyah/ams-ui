'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GlassCard, GlassCardContent, GlassCardHeader, GlassCardTitle } from '@/components/ui/glass-card';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Edit, Trash2, FileText, ArrowLeft, Save, Image as ImageIcon } from 'lucide-react';
import { motion } from 'framer-motion';

import { CMSPostForm } from './form';
import { ViewToggle, ViewMode } from '@/components/ui/view-toggle';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { apiClient } from '@/lib/api';
import { alertActions } from '@/store/useAlertStore';
import { getErrorMessage } from '@/lib/get-error-message';

type PostListItem = {
  id: number;
  title: string;
  slug: string;
  content: string;
  author: string;
  status: string;
  date: string;
  meta_title?: string;
  meta_description?: string;
};

export interface CMSPostsViewProps {
  resource?: 'posts' | 'pages';
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
      type: "spring" as const,
      stiffness: 100
    }
  }
};

export default function CMSPostsView({ resource = 'posts' }: CMSPostsViewProps) {
  const cmsApi = resource === 'pages' ? apiClient.cms.pages : apiClient.cms.posts;
  const isPages = resource === 'pages';
  const [view, setView] = useState<'list' | 'editor'>('list');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [posts, setPosts] = useState<PostListItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 8;

  const filteredPosts = posts.filter(post => 
    post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    post.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
    post.author.toLowerCase().includes(searchQuery.toLowerCase())
  );

  React.useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  const paginatedPosts = filteredPosts.slice((page - 1) * perPage, page * perPage);

  const loadPosts = React.useCallback(async () => {
    try {
      const response = await cmsApi.list({ limit: 100 });
      const records = response.data?.data ?? response.data ?? [];
      const list = Array.isArray(records) ? records : [];
      setPosts(list.map((post: any) => ({
        id: post.id,
        title: post.title,
        slug: post.slug ?? '',
        content: post.content ?? '',
        author: post.author?.name ?? 'Admin',
        status: (post.status || 'draft').charAt(0).toUpperCase() + (post.status || 'draft').slice(1),
        date: post.created_at,
        meta_title: post.meta_title ?? '',
        meta_description: post.meta_description ?? '',
      })));
    } catch (error) {
      console.error(`Failed to load ${resource}:`, error);
    }
  }, [cmsApi, resource]);

  React.useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handleEdit = (id: number | null) => {
    setEditingId(id);
    setView('editor');
  };

  const handleSave = async (data: {
    title: string;
    content: string;
    status: string;
    meta_title?: string;
    meta_description?: string;
  }) => {
    const payload = {
      title: data.title,
      content: data.content,
      status: data.status.toLowerCase(),
      ...(isPages ? { meta_title: data.meta_title, meta_description: data.meta_description } : {}),
    };

    const label = isPages ? 'Page' : 'Post';
    try {
      if (editingId) {
        await cmsApi.update(editingId, payload);
        alertActions.success(
          `${label} berhasil diperbarui`,
          `${data.title} disimpan dengan status ${data.status}.`
        );
      } else {
        await cmsApi.create(payload);
        alertActions.success(
          data.status === 'Published' ? `${label} berhasil dipublikasikan` : 'Draft berhasil disimpan',
          `${data.title} disimpan dengan status ${data.status}.`
        );
      }

      await loadPosts();
      setView('list');
    } catch (error) {
      alertActions.error(
        `Gagal menyimpan ${label.toLowerCase()}`,
        getErrorMessage(error, `${data.title} gagal disimpan.`)
      );
    }
  };

  const handleDelete = async (id: number) => {
    const label = isPages ? 'halaman' : 'post';
    if (!window.confirm(`Apakah Anda yakin ingin menghapus ${label} ini?`)) return;

    const postTitle = posts.find((post) => post.id === id)?.title || `#${id}`;
    try {
      await cmsApi.remove(id);
      setPosts((currentPosts) => currentPosts.filter((post) => post.id !== id));
      alertActions.success('Berhasil dihapus', `${postTitle} telah dihapus.`);
    } catch (error: any) {
      console.error('Failed to delete item:', error);
      alertActions.error(
        'Gagal menghapus item',
        getErrorMessage(error, `${postTitle} gagal dihapus.`)
      );
    }
  };

  if (view === 'editor') {
    return (
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        <CMSPostForm 
          resource={resource}
          editingId={editingId}
          initialData={editingId ? posts.find((post) => post.id === editingId) : undefined}
          onCancel={() => setView('list')}
          onSave={handleSave}
        />
      </motion.div>
    );
  }

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <motion.div variants={itemVariants}>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            {isPages ? 'Static Pages (CMS)' : 'Blog Posts'}
          </h2>
          <p className="text-sm text-muted-foreground">
            {isPages ? 'Kelola halaman statis website (About, FAQ, Syarat & Ketentuan).' : 'Manage articles and content.'}
          </p>
        </motion.div>
        <Button 
          onClick={() => handleEdit(null)}
          className="min-h-10 px-4 py-2"
        >
          <Plus className="mr-2 h-4 w-4" /> {isPages ? 'Create New Page' : 'Create New Post'}
        </Button>
      </div>
      
      <motion.div variants={itemVariants}>
        <GlassCard className="overflow-hidden">
          <GlassCardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <GlassCardTitle>{isPages ? 'All Pages' : 'All Posts'}</GlassCardTitle>
              <div className="flex items-center gap-2">
                <ViewToggle view={viewMode} onViewChange={setViewMode} />
                <div className="relative">
                  <Search className="absolute left-2.5 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder={isPages ? 'Search pages...' : 'Search posts...'}
                    className="pl-8 w-[200px] lg:w-[280px] min-h-10 bg-background border-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </GlassCardHeader>
          <GlassCardContent>
            <div className={viewMode === 'list' ? "overflow-x-auto" : ""}>
              {viewMode === 'list' ? (
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Title</th>
                      <th className="px-4 py-3 font-medium">Author</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedPosts.map((post, index) => (
                      <motion.tr 
                        key={post.id} 
                        className="border-b border-border last:border-0 hover:bg-muted transition-colors"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded bg-primary/20 flex items-center justify-center text-primary border border-primary/20">
                              <FileText className="h-4 w-4" />
                            </div>
                            <span className="font-medium text-foreground">{post.title}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{post.author}</td>
                        <td className="px-4 py-3">
                          <Badge 
                            variant={post.status === 'Published' ? 'default' : 'secondary'}
                            className={post.status === 'Published' ? 'bg-[#EDF3EC] text-[#346538] border-[#D5E5D3] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60' : 'bg-muted text-muted-foreground border-border'}
                          >
                            {post.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{post.date}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(post.id)} className="hover:bg-primary/20 hover:text-primary">
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(post.id)} className="text-destructive hover:text-destructive-foreground hover:bg-destructive/20">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {paginatedPosts.map((post, index) => (
                    <motion.div 
                      key={post.id} 
                      className="bg-card border border-border rounded-xl p-4 flex flex-col hover:bg-muted transition-colors"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="h-10 w-10 rounded bg-primary/20 flex items-center justify-center text-primary border border-primary/20">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(post.id)} className="h-8 w-8 hover:bg-primary/20 hover:text-primary">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(post.id)} className="h-8 w-8 text-destructive hover:text-destructive-foreground hover:bg-destructive/20">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <h3 className="font-semibold text-lg mb-1 line-clamp-2">{post.title}</h3>
                      <p className="text-sm text-muted-foreground mb-4">By {post.author}</p>
                      
                      <div className="mt-auto pt-4 flex justify-between items-center border-t border-border">
                        <div className="text-xs text-muted-foreground">{post.date}</div>
                        <Badge 
                          variant={post.status === 'Published' ? 'default' : 'secondary'}
                          className={post.status === 'Published' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' : 'bg-muted text-muted-foreground border-border'}
                        >
                          {post.status}
                        </Badge>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
            <PaginationControls
              currentPage={page}
              lastPage={Math.ceil(filteredPosts.length / perPage) || 1}
              total={filteredPosts.length}
              from={filteredPosts.length > 0 ? (page - 1) * perPage + 1 : 0}
              to={filteredPosts.length > 0 ? Math.min(page * perPage, filteredPosts.length) : 0}
              onPageChange={setPage}
              itemLabel="posts"
            />
          </GlassCardContent>
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
