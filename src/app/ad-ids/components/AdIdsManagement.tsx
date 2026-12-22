"use client";

import React, { useMemo, useState } from "react";
import {
  Button,
  Card,
  Flex,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Typography,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCategory } from "../../../../public/API/category";
import {
  createAdIds,
  deleteAdIds,
  getAdIds,
  updateAdIds,
} from "../../../../public/API/adIds";

const { Title, Paragraph } = Typography;

const LIST_OPTIONS = { page: 1, size: 100, sort: "createdAt:-1" };

const AD_FIELDS = [
  { name: "appOpen", label: "App Open Ad" },
  { name: "interstitial", label: "Interstitial Ad" },
  { name: "native", label: "Native Ad" },
  { name: "banner", label: "Banner Ad" },
] as const;

const getId = (value: any) =>
  !value ? "" : typeof value === "string" ? value : value._id || "";

const AdIdsManagement = () => {
  const [form] = Form.useForm();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<any>(null);
  const queryClient = useQueryClient();

  const categoryQuery = useQuery({
    queryKey: ["categories", "options"],
    queryFn: () => getCategory(LIST_OPTIONS),
  });

  const listingQuery = useQuery({
    queryKey: ["ad-ids", "list"],
    queryFn: () => getAdIds({ ...LIST_OPTIONS, populate: "category" }),
  });

  const listingData = listingQuery.data?.data || [];

  // Categories that already have an Ad IDs set cannot be picked again.
  const usedCategoryIds = useMemo(
    () => new Set<string>(listingData.map((item: any) => getId(item.category))),
    [listingData],
  );

  const categoryOptions = useMemo(
    () =>
      (categoryQuery.data?.data || []).map((item: any) => ({
        label: usedCategoryIds.has(item._id)
          ? `${item.name} (Ad IDs already created)`
          : item.name,
        value: item._id,
        disabled: usedCategoryIds.has(item._id),
      })),
    [categoryQuery.data, usedCategoryIds],
  );

  const closeModal = () => {
    form.resetFields();
    setEditingRecord(null);
    setIsModalOpen(false);
  };

  const openCreateModal = () => {
    setEditingRecord(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEditModal = (record: any) => {
    setEditingRecord(record);
    form.resetFields();
    form.setFieldsValue({
      category: getId(record.category),
      appOpen: record.appOpen,
      interstitial: record.interstitial,
      native: record.native,
      banner: record.banner,
    });
    setIsModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editingRecord?._id) {
        const { category: _category, ...rest } = values;
        return updateAdIds(editingRecord._id, rest);
      }
      return createAdIds(values);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["ad-ids", "list"] });
      closeModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAdIds(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["ad-ids", "list"] }),
  });

  const columns = [
    {
      title: "Category",
      key: "category",
      render: (_: unknown, record: any) => record.category?.name || "-",
    },
    ...AD_FIELDS.map((field) => ({
      title: field.label,
      dataIndex: field.name,
      key: field.name,
      render: (value: string) => value || "-",
    })),
    {
      title: "Action",
      key: "action",
      render: (_: unknown, record: any) => (
        <Space>
          <Button onClick={() => openEditModal(record)}>Edit</Button>
          <Popconfirm
            title="Delete Ad IDs?"
            description="This action cannot be undone."
            okText="Delete"
            okButtonProps={{ danger: true, loading: deleteMutation.isPending }}
            onConfirm={() => deleteMutation.mutate(record._id)}
          >
            <Button danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Flex
        justify="space-between"
        align="flex-start"
        gap={16}
        wrap
        style={{ marginBottom: 16 }}
      >
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>
            Ad IDs
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Manage the ad unit IDs for each category. Each category can have
            one set.
          </Paragraph>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
          Create Ad IDs
        </Button>
      </Flex>

      <Card>
        <Table
          rowKey="_id"
          columns={columns}
          dataSource={listingData}
          loading={listingQuery.isLoading}
          scroll={{ x: "max-content" }}
          pagination={{ pageSize: 10 }}
          locale={{ emptyText: "No Ad IDs created yet." }}
        />
      </Card>

      <Modal
        title={editingRecord ? "Edit Ad IDs" : "Create Ad IDs"}
        open={isModalOpen}
        onCancel={closeModal}
        onOk={() => form.submit()}
        okText={editingRecord ? "Update" : "Create"}
        confirmLoading={saveMutation.isPending}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => saveMutation.mutate(values)}
        >
          <Form.Item
            label="Category"
            name="category"
            rules={[{ required: true, message: "Please select a category" }]}
          >
            <Select
              placeholder="Select category"
              options={categoryOptions}
              loading={categoryQuery.isLoading}
              disabled={Boolean(editingRecord)}
              showSearch
              optionFilterProp="label"
            />
          </Form.Item>

          <Form.Item noStyle shouldUpdate={(p, c) => p.category !== c.category}>
            {({ getFieldValue }) =>
              getFieldValue("category")
                ? AD_FIELDS.map((field) => (
                    <Form.Item
                      key={field.name}
                      label={field.label}
                      name={field.name}
                    >
                      <Input placeholder="ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx" />
                    </Form.Item>
                  ))
                : null
            }
          </Form.Item>

          {saveMutation.error ? (
            <Paragraph type="danger" style={{ marginBottom: 0 }}>
              {(saveMutation.error as Error)?.message || "Unable to save Ad IDs."}
            </Paragraph>
          ) : null}
        </Form>
      </Modal>
    </div>
  );
};

export default AdIdsManagement;
