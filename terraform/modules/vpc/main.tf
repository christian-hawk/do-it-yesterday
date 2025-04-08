data "aws_availability_zones" "available" {}

resource "aws_vpc" "default" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true

  tags = merge({
    "Name" = "${var.environment}-${var.name}-vpc"
  }, var.additional_tags)
}

# Internet Gateway
resource "aws_internet_gateway" "default" {
  vpc_id = aws_vpc.default.id

  tags = merge({
    "Name" = "${var.environment}-${var.name}-igw"
  }, var.additional_tags)
}

# Private Subnets
resource "aws_subnet" "private_subnets" {
  count             = length(var.private_subnets)
  vpc_id            = aws_vpc.default.id
  availability_zone = data.aws_availability_zones.available.names[count.index]
  cidr_block        = var.private_subnets[count.index]

  tags = merge({
    "Name" = "${var.environment}-${var.name}-private-subnet-${count.index}"
  }, var.additional_tags)
}

resource "aws_route_table" "private" {
  count  = length(var.private_subnets)
  vpc_id = aws_vpc.default.id

  tags = merge({
    "Name" = "${var.environment}-${var.name}-private-rt-${count.index}"
  }, var.additional_tags)
}

resource "aws_route_table_association" "private" {
  count          = length(var.private_subnets)
  subnet_id      = aws_subnet.private_subnets[count.index].id
  route_table_id = aws_route_table.private[count.index].id
}

# Public Subnets
resource "aws_subnet" "public_subnets" {
  count                   = length(var.public_subnets)
  vpc_id                  = aws_vpc.default.id
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  cidr_block              = var.public_subnets[count.index]
  map_public_ip_on_launch = true

  tags = merge({
    "Name" = "${var.environment}-${var.name}-public-subnet-${count.index}"
  }, var.additional_tags)
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.default.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.default.id
  }

  tags = merge({
    "Name" = "${var.environment}-${var.name}-public-rt"
  }, var.additional_tags)
}

resource "aws_route_table_association" "public" {
  count          = length(var.public_subnets)
  subnet_id      = aws_subnet.public_subnets[count.index].id
  route_table_id = aws_route_table.public.id
}

# NAT
resource "aws_eip" "nat" {
  count  = var.nat_ha ? length(var.private_subnets) : 1
  domain = "vpc"

  tags = merge({
    "Name" = "${var.environment}-${var.name}-nat-eip-${count.index}"
  }, var.additional_tags)
}

resource "aws_nat_gateway" "default" {
  count         = var.nat_ha ? length(var.private_subnets) : 1
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = var.nat_ha ? aws_subnet.public_subnets[count.index].id : aws_subnet.public_subnets[0].id
  depends_on    = [aws_internet_gateway.default]

  tags = merge({
    "Name" = "${var.environment}-${var.name}-nat-gw-${count.index}"
  }, var.additional_tags)
}

# Mapping private subnets to their route tables and NAT gateways
locals {
  private_subnet_map = { for idx, cidr in var.private_subnets : cidr => {
    route_table_id = aws_route_table.private[idx].id
    nat_gateway_id = aws_nat_gateway.default[var.nat_ha ? idx : 0].id
  } }
}

resource "aws_route" "nat_gateway" {
  for_each = local.private_subnet_map

  route_table_id         = each.value.route_table_id
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = each.value.nat_gateway_id
}

# Network ACL
resource "aws_network_acl" "this" {
  vpc_id = aws_vpc.default.id
  subnet_ids = concat(
    aws_subnet.private_subnets[*].id,
    aws_subnet.public_subnets[*].id
  )

  # Rule to block RDP (port 3389) inbound
  ingress {
    rule_no    = 101
    protocol   = "tcp"
    action     = "deny"
    from_port  = 3389
    to_port    = 3389
    cidr_block = "0.0.0.0/0"
  }

  # Rule to permit all traffic (lowest priority)
  ingress {
    rule_no    = 32766
    protocol   = "-1" # Any protocol
    action     = "allow"
    from_port  = 0
    to_port    = 0
    cidr_block = "0.0.0.0/0"
  }

  egress {
    rule_no    = 100
    protocol   = "-1" # Any protocol
    action     = "allow"
    from_port  = 0
    to_port    = 0
    cidr_block = "0.0.0.0/0"
  }

  tags = merge({
    "Name" = "${var.environment}-${var.name}-acl"
  }, var.additional_tags)
}

resource "aws_vpc_endpoint" "this" {
  for_each          = var.endpoint_config
  vpc_id            = aws_vpc.default.id
  service_name      = each.value.service_name
  vpc_endpoint_type = each.value.endpoint_type

  # Use private subnets for Interface endpoints
  subnet_ids = each.value.endpoint_type == "Interface" ? aws_subnet.private_subnets[*].id : null

  # Use private route tables for Gateway endpoints
  route_table_ids     = each.value.endpoint_type == "Gateway" ? aws_route_table.private[*].id : null
  private_dns_enabled = each.value.endpoint_type == "Interface" ? each.value.private_dns : null
  security_group_ids  = each.value.endpoint_type == "Interface" ? each.value.security_group_ids : null

  policy = each.value.policy

  tags = {
    Name = "${each.key}-endpoint"
  }
}
