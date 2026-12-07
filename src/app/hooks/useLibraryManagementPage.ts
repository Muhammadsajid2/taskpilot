"use client";

import { Form } from "antd";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createCategory,
  getCategory,
  updateCategory,
} from "../../../public/API/category";
import {
  createSubCategory,
  deleteSubCategory,
  getSubCategory,
  updateSubCategory,
} from "../../../public/API/subCategory";
import {
  createVideo,
  deleteVideo,
  getVideos,
  updateVideo,
} from "../../../public/API/video";
import {
  createAlert,
  deleteAlert,
  getAlerts,
  updateAlert,
} from "../../../public/API/alert";
import { deleteCategory } from "../../../public/API/category";

const LIST_OPTIONS = {
  page: 1,
  size: 100,
  sort: "createdAt:-1",
};

const PAGE_COPY = {
  category: {
    title: "Categories",
    description: "Create and review the top-level media categories.",
    buttonLabel: "Create Category",
    emptyText: "No categories created yet.",
  },
  "sub-category": {
    title: "Sub Categories",
    description: "Manage the sub categories linked to each category.",
    buttonLabel: "Create Sub Category",
    emptyText: "No sub categories created yet.",
  },
  videos: {
    title: "Videos",
    description: "Manage video records and sub category links.",
    buttonLabel: "Create Video",
    emptyText: "No videos created yet.",
  },
  alerts: {
    title: "Alerts",
    description: "Manage alert links and control which single alert is active.",
    buttonLabel: "Create Alert",
    emptyText: "No alerts created yet.",
  },
};

const getId = (value: any) => {
  if (!value) return "";
  return typeof value === "string" ? value : value._id || "";
};

const getIds = (value: any) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((item) => getId(item)).filter(Boolean);
  const id = getId(value);
  return id ? [id] : [];
};

const normalizeVideoPayload = (values: any) => {
  const isMpd = values.linkType === "mpd";

  return {
    ...values,
    url: (values.url || "")
      .split(/\r?\n|,/)
      .map((item: string) => item.trim())
      .filter(Boolean),
    // Clear keys are only used for MPD links.
    clearKey1: isMpd ? values.clearKey1?.trim() : null,
    clearKey2: isMpd ? values.clearKey2?.trim() : null,
  };
};

// Category, sub category and video store status as "Active" / "InActive";
// records saved before the field existed have none and count as Active.
export const isRecordActive = (record: any) => {
  const status = record?.status;
  if (status === undefined || status === null || status === "") return true;
  if (typeof status === "boolean") return status;
  const key = String(status).trim().toLowerCase().replace(/[\s_-]/g, "");
  return !["inactive", "false", "0", "disabled", "off"].includes(key);
};
const toStatus = (active: boolean) => (active ? "Active" : "InActive");

const useLibraryManagementPage = (
  type: "category" | "sub-category" | "videos" | "alerts",
) => {
  const [form] = Form.useForm();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<any>(null);
  const queryClient = useQueryClient();

  const isCategoryPage = type === "category";
  const isSubCategoryPage = type === "sub-category";
  const isVideoPage = type === "videos";
  const isAlertPage = type === "alerts";
  const pageCopy = PAGE_COPY[type];
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);

  const categoryQuery = useQuery({
    queryKey: ["categories", "options"],
    queryFn: () => getCategory(LIST_OPTIONS),
    enabled: isSubCategoryPage,
  });

  const subCategoryQuery = useQuery({
    queryKey: ["sub-categories", "options"],
    queryFn: () =>
      getSubCategory({
        ...LIST_OPTIONS,
        populate: "category",
      }),
    enabled: isVideoPage,
  });

  const listingQuery = useQuery({
    queryKey: [type, "list"],
    queryFn: () => {
      if (isCategoryPage) {
        return getCategory(LIST_OPTIONS);
      }

      if (isSubCategoryPage) {
        return getSubCategory({
          ...LIST_OPTIONS,
          populate: "category",
        });
      }

      if (isAlertPage) {
        return getAlerts(LIST_OPTIONS);
      }

      return getVideos({
        ...LIST_OPTIONS,
        populate: "category subCategory",
      });
    },
  });

  const categoryOptions = useMemo(
    () =>
      (categoryQuery.data?.data || []).map((item: any) => ({
        label: item.name,
        value: item._id,
      })),
    [categoryQuery.data],
  );

  const subCategoryOptions = useMemo(() => {
    const items = subCategoryQuery.data?.data || [];

    return items.map((item: any) => ({
      label: item.name,
      value: item._id,
    }));
  }, [subCategoryQuery.data]);

  const closeModal = () => {
    form.resetFields();
    setEditingRecord(null);
    setIsModalOpen(false);
  };

  const openCreateModal = () => {
    setEditingRecord(null);
    form.resetFields();
    form.setFieldValue("highlights", false);
    form.setFieldValue("status", true);
    if (isVideoPage) form.setFieldValue("linkType", "m3u8");
    setIsModalOpen(true);
  };

  const openEditModal = (record: any) => {
    setEditingRecord(record);
    form.resetFields();

    if (isCategoryPage) {
      form.setFieldsValue({
        name: record.name,
        img: record.img,
        description: record.description,
        status: isRecordActive(record),
      });
    } else if (isSubCategoryPage) {
      form.setFieldsValue({
        category: getIds(record.category),
        name: record.name,
        img: record.img,
        description: record.description,
        status: isRecordActive(record),
      });
    } else if (isAlertPage) {
      form.setFieldsValue({
        label: record.label,
        url: record.url,
        thumbnail: record.thumbnail,
        status: Boolean(record.status),
      });
    } else {
      form.setFieldsValue({
        label: record.label,
        subCategory: getIds(record.subCategory),
        img: record.img,
        url: (record.url || []).join("\n"),
        linkType: record.linkType || "m3u8",
        clearKey1: record.clearKey1 || undefined,
        clearKey2: record.clearKey2 || undefined,
        description: record.description,
        highlights: Boolean(record.highlights),
        status: isRecordActive(record),
      });
    }

    setIsModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: any) => {
      let payload = isVideoPage ? normalizeVideoPayload(values) : values;
      // Alerts keep a boolean status; the other modules use Active / InActive.
      if (!isAlertPage) {
        payload = { ...payload, status: toStatus(values.status !== false) };
      }

      if (editingRecord?._id) {
        if (isCategoryPage) return updateCategory(editingRecord._id, payload);
        if (isSubCategoryPage) {
          return updateSubCategory(editingRecord._id, payload);
        }
        if (isAlertPage) return updateAlert(editingRecord._id, payload);
        return updateVideo(editingRecord._id, payload);
      }

      if (isCategoryPage) return createCategory(payload);
      if (isSubCategoryPage) return createSubCategory(payload);
      if (isAlertPage) return createAlert(payload);
      return createVideo(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [type, "list"] });

      if (isCategoryPage) {
        await queryClient.invalidateQueries({ queryKey: ["categories"] });
      }

      if (isSubCategoryPage) {
        await queryClient.invalidateQueries({ queryKey: ["sub-categories"] });
      }

      closeModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (isCategoryPage) return deleteCategory(id);
      if (isSubCategoryPage) return deleteSubCategory(id);
      if (isAlertPage) return deleteAlert(id);
      return deleteVideo(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [type, "list"] });

      if (isCategoryPage) {
        await queryClient.invalidateQueries({ queryKey: ["categories"] });
      }

      if (isSubCategoryPage) {
        await queryClient.invalidateQueries({ queryKey: ["sub-categories"] });
      }
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const payload = { status: toStatus(active) };
      if (isCategoryPage) return updateCategory(id, payload);
      if (isSubCategoryPage) return updateSubCategory(id, payload);
      return updateVideo(id, payload);
    },
    // Flip the switch immediately and roll back if the request fails, so the
    // table never shows the old value while the PATCH is in flight.
    onMutate: async ({ id, active }) => {
      setStatusUpdatingId(id);
      await queryClient.cancelQueries({ queryKey: [type, "list"] });
      const previous = queryClient.getQueryData([type, "list"]);
      queryClient.setQueryData([type, "list"], (old: any) =>
        old?.data
          ? {
              ...old,
              data: old.data.map((item: any) =>
                item._id === id ? { ...item, status: toStatus(active) } : item,
              ),
            }
          : old,
      );
      return { previous };
    },
    onError: (_error, _variables, context: any) => {
      if (context?.previous) {
        queryClient.setQueryData([type, "list"], context.previous);
      }
    },
    onSettled: async () => {
      setStatusUpdatingId(null);
      await queryClient.invalidateQueries({ queryKey: [type, "list"] });
      // Dropdown options on the other pages read these lists too.
      if (isCategoryPage) {
        await queryClient.invalidateQueries({ queryKey: ["categories"] });
      }
      if (isSubCategoryPage) {
        await queryClient.invalidateQueries({ queryKey: ["sub-categories"] });
      }
    },
  });

  const handleStatusChange = (record: any, active: boolean) => {
    if (!record?._id || isAlertPage) return;
    statusMutation.mutate({ id: record._id, active });
  };

  const handleSubmit = (values: any) => {
    if (!isVideoPage) {
      saveMutation.mutate(values);
      return;
    }

    const selectedSubCategoryIds = getIds(values.subCategory);
    const category = Array.from(
      new Set(
        (subCategoryQuery.data?.data || []).flatMap((subCategory: any) =>
          selectedSubCategoryIds.includes(subCategory._id)
            ? getIds(subCategory.category)
            : [],
        ),
      ),
    );

    saveMutation.mutate({ ...values, category });
  };

  const handleDelete = (record: any) => {
    if (!record?._id) return;
    deleteMutation.mutate(record._id);
  };

  return {
    type,
    pageCopy,
    form,
    isModalOpen,
    editingRecord,
    listingData: listingQuery.data?.data || [],
    isListingLoading: listingQuery.isLoading,
    categoryOptions,
    subCategoryOptions,
    isCategoryOptionsLoading: categoryQuery.isLoading,
    isSubCategoryOptionsLoading: subCategoryQuery.isLoading,
    isSavePending: saveMutation.isPending,
    saveError: saveMutation.error as Error | null,
    isDeletePending: deleteMutation.isPending,
    openCreateModal,
    openEditModal,
    closeModal,
    handleSubmit,
    handleDelete,
    handleStatusChange,
    statusUpdatingId,
  };
};

export default useLibraryManagementPage;
